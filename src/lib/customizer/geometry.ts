"use client";

/**
 * GEOMETRÍA — construcción del modelo imprimible a partir del GLB original.
 *
 * El atlas UV original de ambos modelos está fragmentado y frente/espalda
 * SOLAPAN, así que NO se estampa sobre el atlas: se construye una malla por
 * región (frente/espalda/mangas exterior + interior) con un atributo propio
 * `printUv` que proyecta planamente cada región en su espacio de impresión.
 * El shader del material mezcla el estampado (textura del compositor) sobre
 * la tela original: los pliegues, costuras y mapas PBR quedan intactos y el
 * diseño sigue la geometría de verdad (nada de imágenes planas flotando).
 *
 * El GLB original nunca se modifica; los GLB de public/models se sirven tal
 * cual y esta transformación ocurre en memoria en cada carga.
 */

import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { GarmentConfig, SurfaceId } from "@/types/customizer";
import { modelPath } from "@/config/garments";
import { getComposer } from "./texture-composer";

export type RegionId = "outerFront" | "outerBack" | "sleeveL" | "sleeveR" | "interior";

export interface GarmentRuntime {
  group: THREE.Group;
  printMaterials: Partial<Record<SurfaceId, THREE.MeshStandardMaterial>>;
  interiorMaterial: THREE.MeshStandardMaterial;
  fabricMap: THREE.Texture | null;
  fabricNormal: THREE.Texture | null;
  /** Recarga de textura de impresión tras reconstruir (por si el compilador la comparte). */
  dispose(): void;
}

interface LoadedGltf {
  gltf: GLTF;
  position: Float32Array;
  normal: Float32Array;
  uv: Float32Array;
  index: Uint32Array;
  fabricMap: THREE.Texture | null;
  fabricNormal: THREE.Texture | null;
  /** Siempre identidad: las transformaciones del GLB ya están horneadas. */
  world: THREE.Matrix4;
}

const gltfCache = new Map<string, Promise<LoadedGltf>>();

const IDENTITY = new THREE.Matrix4();

/**
 * Carga un GLB y extrae sus atributos crudos (con caché por modelo).
 *
 * Recorre TODAS las mallas del archivo — el Kids es un modelo de TRES
 * mallas (cuello 1.214 + cuerpo 53.720 + etiqueta 68 = 55.002 triángulos)
 * y antes solo se tomaba la primera, descartando el resto de la prenda.
 * La transformación mundo de cada nodo (rotación X+90°, escala 0.01 y
 * traslación del export de Blender del Kids) se hornea UNA sola vez aquí;
 * `world` sale como identidad para que buildRegion no vuelva a aplicarla
 * (evita dobles transformaciones).
 *
 * Si el config declara `normalize.height`, la geometría se normaliza con
 * escala UNIFORME (altura de presentación) y centrado en el origen, igual
 * que classic/oversize: los umbrales, proyecciones y marcos del config
 * viven en ese espacio canónico.
 */
function loadGarment(g: GarmentConfig): Promise<LoadedGltf> {
  const cached = gltfCache.get(g.id);
  if (cached) return cached;
  const p = new Promise<LoadedGltf>((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.load(
      modelPath(g),
      (gltf) => {
        gltf.scene.updateMatrixWorld(true);
        const meshes: THREE.Mesh[] = [];
        gltf.scene.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh && m.geometry && m.geometry.getAttribute("position")) {
            meshes.push(m);
          }
        });
        if (meshes.length === 0) {
          reject(new Error("El GLB no contiene ninguna malla"));
          return;
        }
        // Plan de concatenación: base de vértices/índices por malla.
        let vTotal = 0;
        let iTotal = 0;
        const parts = meshes.map((mesh) => {
          const geo = mesh.geometry;
          const vCount = geo.getAttribute("position").count;
          const idx = geo.getIndex();
          const iCount = idx ? idx.count : vCount;
          const part = { mesh, vCount, iCount, idx, vBase: vTotal, iBase: iTotal };
          vTotal += vCount;
          iTotal += iCount;
          return part;
        });
        const position = new Float32Array(vTotal * 3);
        const normal = new Float32Array(vTotal * 3);
        const uv = new Float32Array(vTotal * 2);
        const index = new Uint32Array(iTotal);
        const posVec = new THREE.Vector3();
        const nrmVec = new THREE.Vector3();
        for (const part of parts) {
          const geo = part.mesh.geometry;
          const posA = geo.getAttribute("position") as THREE.BufferAttribute;
          const nrmA = geo.getAttribute("normal") as THREE.BufferAttribute | undefined;
          const uvA = geo.getAttribute("uv") as THREE.BufferAttribute | undefined;
          const world = part.mesh.matrixWorld;
          const bake = !world.equals(IDENTITY); // solo si el nodo transforma
          const nMat = bake ? new THREE.Matrix3().getNormalMatrix(world) : null;
          for (let i = 0; i < part.vCount; i++) {
            const vo = (part.vBase + i) * 3;
            posVec.fromBufferAttribute(posA, i);
            if (bake) posVec.applyMatrix4(world);
            position[vo] = posVec.x;
            position[vo + 1] = posVec.y;
            position[vo + 2] = posVec.z;
            if (nrmA) {
              nrmVec.fromBufferAttribute(nrmA, i);
              if (nMat) nrmVec.applyMatrix3(nMat).normalize();
              normal[vo] = nrmVec.x;
              normal[vo + 1] = nrmVec.y;
              normal[vo + 2] = nrmVec.z;
            }
            if (uvA) {
              const uo = (part.vBase + i) * 2;
              uv[uo] = uvA.getX(i);
              uv[uo + 1] = uvA.getY(i);
            }
          }
          if (part.idx) {
            for (let k = 0; k < part.iCount; k++) {
              index[part.iBase + k] = part.idx.getX(k) + part.vBase;
            }
          } else {
            for (let k = 0; k < part.iCount; k++) {
              index[part.iBase + k] = k + part.vBase;
            }
          }
        }
        // Normalización opcional declarada en el config (solo Kids):
        // escala UNIFORME por altura de presentación + centrado en el
        // origen, calculada sobre el bbox real de la geometría cargada.
        if (g.normalize?.height) {
          const mn = new THREE.Vector3(Infinity, Infinity, Infinity);
          const mx = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
          for (let i = 0; i < vTotal; i++) {
            mn.min(posVec.set(position[i * 3], position[i * 3 + 1], position[i * 3 + 2]));
            mx.max(posVec);
          }
          const height = Math.max(mx.y - mn.y, 1e-9);
          const s = g.normalize.height / height;
          const cx = (mn.x + mx.x) / 2;
          const cy = (mn.y + mx.y) / 2;
          const cz = (mn.z + mx.z) / 2;
          for (let i = 0; i < vTotal; i++) {
            position[i * 3] = (position[i * 3] - cx) * s;
            position[i * 3 + 1] = (position[i * 3 + 1] - cy) * s;
            position[i * 3 + 2] = (position[i * 3 + 2] - cz) * s;
          }
        }
        // Texturas de tela: primera malla que traiga mapa (el Kids de
        // tres mallas no trae texturas; su material es color plano).
        let fabricMap: THREE.Texture | null = null;
        let fabricNormal: THREE.Texture | null = null;
        for (const mesh of meshes) {
          const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
          const std = mat as THREE.MeshStandardMaterial | undefined;
          if (std?.map) {
            fabricMap = std.map;
            fabricNormal = std.normalMap ?? null;
            break;
          }
        }
        if (process.env.NODE_ENV !== "production") {
          const expected = Object.values(g.faceCounts).reduce((a, b) => a + b, 0);
          const loaded = iTotal / 3;
          if (loaded !== expected) {
            console.warn(
              `[customizer] ${g.id}: ${loaded} triángulos cargados, el config declara ${expected} — ¿se reemplazó el GLB?`,
            );
          }
        }
        resolve({
          gltf,
          position,
          normal,
          uv,
          index,
          fabricMap,
          fabricNormal,
          world: IDENTITY, // las transformaciones ya están horneadas
        });
      },
      undefined,
      (err) => reject(err),
    );
  });
  gltfCache.set(g.id, p);
  return p;
}

/** Clasifica una cara por región usando los umbrales REALES del config. */
function classifyFace(
  g: GarmentConfig,
  cx: number,
  cy: number,
  cz: number,
  nz: number,
  regions: RegionId[],
  face: number,
): void {
  if (Math.abs(cx) >= g.xThreshold) {
    if (nz > 0.3) regions[face] = cx < 0 ? "sleeveL" : "sleeveR";
    else regions[face] = "interior";
  } else if (cz > 0 && nz > 0.3) {
    regions[face] = "outerFront";
  } else if (cz < 0 && nz < -0.3) {
    regions[face] = "outerBack";
  } else {
    regions[face] = "interior";
  }
}

/** Proyecta un vértice (x,y) al espacio de impresión de una superficie. */
function projectPrintUv(g: GarmentConfig, surface: SurfaceId, x: number, y: number): [number, number] {
  if (surface === "front" || surface === "back") {
    const { x0, x1, y0, y1 } = g.projection;
    return [(x - x0) / (x1 - x0), (y - y0) / (y1 - y0)];
  }
  const f = g.surfaces[surface].frame;
  if (!f) return [0, 0];
  const rx = x - f.anchor[0];
  const ry = y - f.anchor[1];
  const s = rx * f.aHat[0] + ry * f.aHat[1];
  const c = rx * f.cHat[0] + ry * f.cHat[1];
  const cRange = Math.max(f.cRange[1] - f.cRange[0], 1e-6);
  const sRange = Math.max(f.sRange[1] - f.sRange[0], 1e-6);
  return [(c - f.cRange[0]) / cRange, (s - f.sRange[0]) / sRange];
}

const PRINT_UNIFORM = "ferPrintMap";

/** Parchea un material estándar para muestrear el estampado sobre la tela. */
function patchPrintMaterial(
  mat: THREE.MeshStandardMaterial,
  surface: SurfaceId,
  printTexture: THREE.Texture,
): void {
  mat.userData[PRINT_UNIFORM] = printTexture;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms[PRINT_UNIFORM] = { value: mat.userData[PRINT_UNIFORM] };
    // VÉRTICES: atributo propio + varying
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute vec2 printUv;
        varying vec2 vPrintUv;`,
      )
      .replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>
        vPrintUv = printUv;`,
      );
    // FRAGMENTOS: mezcla el estampado tras el color base de la tela.
    // El muestreo NO puede depender de USE_MAP: el Kids de tres mallas no
    // trae texturas de tela y el estampado debe verse igual (la modulación
    // por luminancia de la tela sólo aplica si hay mapa).
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform sampler2D ${PRINT_UNIFORM};
        varying vec2 vPrintUv;`,
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        vec4 ferPrint = texture2D( ${PRINT_UNIFORM}, vPrintUv );
        #ifdef USE_MAP
          float ferFabLum = dot(texture2D( map, vMapUv ).rgb, vec3(0.2126, 0.7152, 0.0722));
        #else
          float ferFabLum = 1.0;
        #endif
        vec3 ferPrintCol = ferPrint.rgb * (0.62 + 0.38 * ferFabLum);
        diffuseColor.rgb = mix(diffuseColor.rgb, ferPrintCol, ferPrint.a);`,
      );
  };
  // Programa distinto del material interior (sin estampado)
  mat.customProgramCacheKey = () => `ferreira-print-${surface}`;
}

/**
 * Kids conserva las mallas GLB originales completas para evitar huecos o
 * transparencias. Los estampados se dibujan en una segunda capa coincidente
 * con las caras exteriores: así el modelo base nunca se recorta ni reconstruye.
 */
function buildKidsDirectRuntime(
  g: GarmentConfig,
  loaded: LoadedGltf,
  color: string,
): GarmentRuntime {
  const group = new THREE.Group();
  group.name = "ferreira-kids-direct-print";
  loaded.gltf.scene.updateMatrixWorld(true);

  const sourceBox = new THREE.Box3().setFromObject(loaded.gltf.scene);
  const center = sourceBox.getCenter(new THREE.Vector3());
  const sourceHeight = Math.max(sourceBox.max.y - sourceBox.min.y, 1e-9);
  const scale = g.normalize?.height ? g.normalize.height / sourceHeight : 1;
  const sharedColor = new THREE.Color(color);
  const ownedMaterials: THREE.Material[] = [];
  const printMaterials: Partial<Record<SurfaceId, THREE.MeshStandardMaterial>> = {};
  const composer = getComposer();
  let firstBaseMaterial: THREE.MeshStandardMaterial | null = null;

  const surfaceForRegion: Partial<Record<RegionId, SurfaceId>> = {
    outerFront: "front",
    outerBack: "back",
    sleeveL: "sleeveL",
    sleeveR: "sleeveR",
  };

  loaded.gltf.scene.traverse((object) => {
    const sourceMesh = object as THREE.Mesh;
    if (!sourceMesh.isMesh || !sourceMesh.geometry?.getAttribute("position")) return;

    const sourceGeometry = sourceMesh.geometry;
    const geometry = sourceGeometry.clone();
    geometry.applyMatrix4(sourceMesh.matrixWorld);
    if (g.normalize?.height) {
      geometry.translate(-center.x, -center.y, -center.z);
      geometry.scale(scale, scale, scale);
    }
    if (!geometry.getAttribute("normal")) geometry.computeVertexNormals();
    geometry.computeBoundingSphere();

    const sourceMaterials = Array.isArray(sourceMesh.material)
      ? sourceMesh.material
      : [sourceMesh.material];
    const baseMaterials = sourceMaterials.map((source) => {
      const material = source.clone();
      const colorMaterial = material as THREE.Material & { color?: THREE.Color };
      if (colorMaterial.color) colorMaterial.color = sharedColor;
      ownedMaterials.push(material);
      if (!firstBaseMaterial && material instanceof THREE.MeshStandardMaterial) {
        firstBaseMaterial = material;
      }
      return material;
    });

    const baseMesh = new THREE.Mesh(
      geometry,
      Array.isArray(sourceMesh.material) ? baseMaterials : baseMaterials[0],
    );
    baseMesh.name = sourceMesh.name || "kids-original-mesh";
    baseMesh.frustumCulled = true;
    group.add(baseMesh);

    const positions = geometry.getAttribute("position") as THREE.BufferAttribute;
    const normals = geometry.getAttribute("normal") as THREE.BufferAttribute;
    const uvs = geometry.getAttribute("uv") as THREE.BufferAttribute | undefined;
    const index = geometry.getIndex();
    const elementCount = index ? index.count : positions.count;
    const buckets = new Map<string, {
      surface: SurfaceId;
      materialIndex: number;
      position: number[];
      normal: number[];
      uv: number[];
      printUv: number[];
    }>();

    const materialIndexAt = (elementOffset: number): number => {
      if (geometry.groups.length === 0) return 0;
      const found = geometry.groups.find(
        (item) => elementOffset >= item.start && elementOffset < item.start + item.count,
      );
      return found?.materialIndex ?? 0;
    };

    for (let offset = 0; offset + 2 < elementCount; offset += 3) {
      const vertexIndices = [
        index ? index.getX(offset) : offset,
        index ? index.getX(offset + 1) : offset + 1,
        index ? index.getX(offset + 2) : offset + 2,
      ];
      const p: THREE.Vector3[] = [];
      const n: THREE.Vector3[] = [];
      for (const vertexIndex of vertexIndices) {
        p.push(new THREE.Vector3().fromBufferAttribute(positions, vertexIndex));
        n.push(new THREE.Vector3().fromBufferAttribute(normals, vertexIndex));
      }
      const cx = (p[0].x + p[1].x + p[2].x) / 3;
      const cy = (p[0].y + p[1].y + p[2].y) / 3;
      const cz = (p[0].z + p[1].z + p[2].z) / 3;
      const nz = (n[0].z + n[1].z + n[2].z) / 3;
      const classified: RegionId[] = [];
      classifyFace(g, cx, cy, cz, nz, classified, 0);
      const surface = surfaceForRegion[classified[0]];
      if (!surface) continue;

      const materialIndex = Math.min(materialIndexAt(offset), baseMaterials.length - 1);
      const key = surface + ":" + materialIndex;
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = { surface, materialIndex, position: [], normal: [], uv: [], printUv: [] };
        buckets.set(key, bucket);
      }
      for (let k = 0; k < 3; k++) {
        const vertexIndex = vertexIndices[k];
        const point = p[k];
        const normal = n[k];
        bucket.position.push(point.x, point.y, point.z);
        bucket.normal.push(normal.x, normal.y, normal.z);
        if (uvs) bucket.uv.push(uvs.getX(vertexIndex), uvs.getY(vertexIndex));
        else bucket.uv.push(0, 0);
        const [u, v] = projectPrintUv(g, surface, point.x, point.y);
        bucket.printUv.push(u, v);
      }
    }

    for (const bucket of buckets.values()) {
      const sourceMaterial = baseMaterials[bucket.materialIndex];
      if (!(sourceMaterial instanceof THREE.MeshStandardMaterial)) {
        console.warn("[customizer] Kids: se omitió un estampado sobre un material que no es MeshStandardMaterial.");
        continue;
      }
      const printGeometry = new THREE.BufferGeometry();
      printGeometry.setAttribute("position", new THREE.Float32BufferAttribute(bucket.position, 3));
      printGeometry.setAttribute("normal", new THREE.Float32BufferAttribute(bucket.normal, 3));
      printGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(bucket.uv, 2));
      printGeometry.setAttribute("printUv", new THREE.Float32BufferAttribute(bucket.printUv, 2));
      printGeometry.computeBoundingSphere();

      const printMaterial = sourceMaterial.clone();
      printMaterial.color = sharedColor;
      // La prenda base permanece intacta debajo; el offset evita z-fighting.
      printMaterial.polygonOffset = true;
      printMaterial.polygonOffsetFactor = -1;
      printMaterial.polygonOffsetUnits = -1;
      patchPrintMaterial(printMaterial, bucket.surface, composer.texture(bucket.surface));
      ownedMaterials.push(printMaterial);
      if (!printMaterials[bucket.surface]) printMaterials[bucket.surface] = printMaterial;

      const printMesh = new THREE.Mesh(printGeometry, printMaterial);
      printMesh.name = "kids-print-" + bucket.surface;
      printMesh.renderOrder = 1;
      printMesh.frustumCulled = true;
      group.add(printMesh);
    }
  });

  const fallbackMaterial = firstBaseMaterial
    ? null
    : new THREE.MeshStandardMaterial({ color: sharedColor, roughness: 0.88, metalness: 0 });
  return {
    group,
    printMaterials,
    interiorMaterial: firstBaseMaterial ?? fallbackMaterial!,
    fabricMap: loaded.fabricMap,
    fabricNormal: loaded.fabricNormal,
    dispose() {
      group.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (mesh.isMesh) mesh.geometry.dispose();
      });
      for (const material of ownedMaterials) material.dispose();
      fallbackMaterial?.dispose();
    },
  };
}

/** Construye el grupo imprimible de una prenda. */
export async function buildGarmentRuntime(g: GarmentConfig, color: string): Promise<GarmentRuntime> {
  const loaded = await loadGarment(g);
  if (g.id === "kids") return buildKidsDirectRuntime(g, loaded, color);

  const { position, normal, uv, index, world } = loaded;
  const faceCount = index.length / 3;
  const regions = new Array<RegionId>(faceCount);

  // 1) clasificación de caras (centroides y normales en coordenadas del modelo)
  for (let f = 0; f < faceCount; f++) {
    const a = index[f * 3], b = index[f * 3 + 1], c = index[f * 3 + 2];
    const cx = (position[a * 3] + position[b * 3] + position[c * 3]) / 3;
    const cy = (position[a * 3 + 1] + position[b * 3 + 1] + position[c * 3 + 1]) / 3;
    const cz = (position[a * 3 + 2] + position[b * 3 + 2] + position[c * 3 + 2]) / 3;
    const nz = normal ? (normal[a * 3 + 2] + normal[b * 3 + 2] + normal[c * 3 + 2]) / 3 : 0;
    classifyFace(g, cx, cy, cz, nz, regions, f);
  }

  // 2) la transformación del nodo GLB se hornea en la geometría nueva
  const bake = !world.equals(new THREE.Matrix4());
  const posVec = new THREE.Vector3();
  const nrmVec = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3().getNormalMatrix(world);

  const group = new THREE.Group();
  group.name = `ferreira-${g.id}`;

  const fabricMap = loaded.fabricMap;
  const fabricNormal = loaded.fabricNormal;

  const makeMaterial = () => {
    const m = new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      roughness: 0.88, // tela mate: el metallicFactor 1.0 original se corrige aquí
      metalness: 0.0,
      // Diagnóstico Kids: DoubleSide permite comprobar si las zonas que desaparecen\n      // tienen caras con winding/normales invertidas. Adultos conservan FrontSide.\n      side: g.id === "kids" ? THREE.DoubleSide : THREE.FrontSide,
    });
    if (fabricMap) m.map = fabricMap;
    if (fabricNormal) m.normalMap = fabricNormal;
    return m;
  };

  const printMaterials: Partial<Record<SurfaceId, THREE.MeshStandardMaterial>> = {};
  const composer = getComposer();

  const regionSurfaces: { region: RegionId; surface: SurfaceId }[] = [
    { region: "outerFront", surface: "front" },
    { region: "outerBack", surface: "back" },
    { region: "sleeveL", surface: "sleeveL" },
    { region: "sleeveR", surface: "sleeveR" },
  ];

  const buildRegion = (region: RegionId, surface: SurfaceId | null, withPrint: boolean) => {
    // cuenta de caras de la región
    let n = 0;
    for (let f = 0; f < faceCount; f++) if (regions[f] === region) n++;
    if (n === 0) return null;
    const vcount = n * 3;
    const pos = new Float32Array(vcount * 3);
    const nor = new Float32Array(vcount * 3);
    const uvs = new Float32Array(vcount * 2);
    const print = withPrint && surface ? new Float32Array(vcount * 2) : null;

    let v = 0;
    for (let f = 0; f < faceCount && v < vcount; f++) {
      if (regions[f] !== region) continue;
      for (let k = 0; k < 3; k++) {
        const vi = index[f * 3 + k];
        posVec.set(position[vi * 3], position[vi * 3 + 1], position[vi * 3 + 2]);
        nrmVec.set(normal[vi * 3], normal[vi * 3 + 1], normal[vi * 3 + 2]);
        if (bake) {
          posVec.applyMatrix4(world);
          nrmVec.applyMatrix3(normalMatrix).normalize();
        }
        pos[v * 3] = posVec.x;
        pos[v * 3 + 1] = posVec.y;
        pos[v * 3 + 2] = posVec.z;
        nor[v * 3] = nrmVec.x;
        nor[v * 3 + 1] = nrmVec.y;
        nor[v * 3 + 2] = nrmVec.z;
        uvs[v * 2] = uv[vi * 2];
        uvs[v * 2 + 1] = uv[vi * 2 + 1];
        if (print && surface) {
          const [pu, pv] = projectPrintUv(g, surface, position[vi * 3], position[vi * 3 + 1]);
          print[v * 2] = pu;
          print[v * 2 + 1] = pv;
        }
        v++;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    if (print) geo.setAttribute("printUv", new THREE.BufferAttribute(print, 2));
    geo.computeBoundingSphere();

    const mat = makeMaterial();
    if (withPrint && surface) {
      patchPrintMaterial(mat, surface, composer.texture(surface));
      printMaterials[surface] = mat;
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = region;
    mesh.frustumCulled = true;
    group.add(mesh);
    return mesh;
  };

  for (const { region, surface } of regionSurfaces) {
    buildRegion(region, surface, true);
  }
  const interiorMesh = buildRegion("interior", null, false);

  return {
    group,
    printMaterials,
    interiorMaterial: (interiorMesh?.material as THREE.MeshStandardMaterial) ?? makeMaterial(),
    fabricMap,
    fabricNormal,
    dispose() {
      group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) m.geometry.dispose();
      });
      for (const m of Object.values(printMaterials)) m?.dispose();
      (interiorMesh?.material as THREE.Material | undefined)?.dispose();
    },
  };
}

/** Descarga el caché de GLB (al desmontar por completo el apartado). */
export function clearGarmentCache(): void {
  void Promise.all(
    [...gltfCache.values()].map(async (p) => {
      try {
        const l = await p;
        l.gltf.scene.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) m.geometry.dispose();
        });
        for (const t of [l.fabricMap, l.fabricNormal]) {
          t?.dispose();
        }
        (l.gltf as unknown as { scene: { clear?: () => void } }).scene.clear?.();
      } catch {
        /* carga fallida: nada que liberar */
      }
    }),
  ).then(() => gltfCache.clear());
}
