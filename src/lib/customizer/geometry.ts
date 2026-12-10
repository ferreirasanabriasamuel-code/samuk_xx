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
  /** Matriz mundo del mesh original (para conservar transformaciones del GLB). */
  world: THREE.Matrix4;
}

const gltfCache = new Map<string, Promise<LoadedGltf>>();

/** Carga un GLB y extrae sus atributos crudos (con caché por modelo). */
function loadGarment(g: GarmentConfig): Promise<LoadedGltf> {
  const cached = gltfCache.get(g.id);
  if (cached) return cached;
  const p = new Promise<LoadedGltf>((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.load(
      modelPath(g),
      (gltf) => {
        // El GLB puede exportar un único "mesh" lógico como VARIAS primitivas
        // (una por material/submaterial) — GLTFLoader las expone como varios
        // THREE.Mesh hermanos bajo el mismo nodo. Si solo tomáramos el primero
        // (como hacía esta función antes) se perdería el resto del cuerpo de
        // la prenda, dejando apenas un fragmento (p.ej. solo el cuello).
        // Por eso acá se recolectan TODAS las mallas y se concatenan sus
        // atributos en un único buffer antes de seguir.
        const meshes: THREE.Mesh[] = [];
        gltf.scene.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh && m.geometry) meshes.push(m);
        });
        if (meshes.length === 0) {
          reject(new Error("El GLB no contiene ninguna malla"));
          return;
        }

        let vertexTotal = 0;
        let indexTotal = 0;
        for (const m of meshes) {
          m.updateMatrixWorld(true);
          const geo = m.geometry;
          const posAttr = geo.getAttribute("position");
          vertexTotal += posAttr.count;
          const idx = geo.getIndex();
          indexTotal += idx ? idx.count : posAttr.count;
        }

        const position = new Float32Array(vertexTotal * 3);
        const normal = new Float32Array(vertexTotal * 3);
        const uv = new Float32Array(vertexTotal * 2);
        const index = new Uint32Array(indexTotal);

        let vOffset = 0; // vértices ya escritos (en vértices, no floats)
        let iOffset = 0; // índices ya escritos
        let fabricMap: THREE.Texture | null = null;
        let fabricNormal: THREE.Texture | null = null;

        for (const m of meshes) {
          const geo = m.geometry;
          const posAttr = geo.getAttribute("position");
          const normAttr = geo.getAttribute("normal");
          const uvAttr = geo.getAttribute("uv");
          const vcount = posAttr.count;

          // Cada malla puede tener su propia transformación local (además de
          // la del nodo raíz); se hornea acá, por-malla, con su matrixWorld
          // real — así no importa si Blender exportó una jerarquía con más
          // de un nodo transformado.
          const mWorld = m.matrixWorld;
          const nMatrix = new THREE.Matrix3().getNormalMatrix(mWorld);
          const pv = new THREE.Vector3();
          const nv = new THREE.Vector3();
          for (let i = 0; i < vcount; i++) {
            pv.fromBufferAttribute(posAttr, i).applyMatrix4(mWorld);
            position[(vOffset + i) * 3] = pv.x;
            position[(vOffset + i) * 3 + 1] = pv.y;
            position[(vOffset + i) * 3 + 2] = pv.z;
            if (normAttr) {
              nv.fromBufferAttribute(normAttr, i).applyMatrix3(nMatrix).normalize();
              normal[(vOffset + i) * 3] = nv.x;
              normal[(vOffset + i) * 3 + 1] = nv.y;
              normal[(vOffset + i) * 3 + 2] = nv.z;
            }
            if (uvAttr) {
              uv[(vOffset + i) * 2] = uvAttr.getX(i);
              uv[(vOffset + i) * 2 + 1] = uvAttr.getY(i);
            }
          }

          const idxAttr = geo.getIndex();
          if (idxAttr) {
            for (let i = 0; i < idxAttr.count; i++) {
              index[iOffset + i] = idxAttr.getX(i) + vOffset;
            }
            iOffset += idxAttr.count;
          } else {
            for (let i = 0; i < vcount; i++) {
              index[iOffset + i] = vOffset + i;
            }
            iOffset += vcount;
          }

          if (!fabricMap || !fabricNormal) {
            const mat = Array.isArray(m.material) ? m.material[0] : m.material;
            const std = mat as THREE.MeshStandardMaterial;
            fabricMap = fabricMap ?? std?.map ?? null;
            fabricNormal = fabricNormal ?? std?.normalMap ?? null;
          }

          vOffset += vcount;
        }

        resolve({
          gltf,
          position,
          normal,
          uv,
          index,
          fabricMap,
          fabricNormal,
          // La transformación ya quedó horneada por-malla arriba (cada una
          // con su propia matrixWorld), así que acá no hay más que aplicar.
          world: new THREE.Matrix4(),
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
    // FRAGMENTOS: mezcla el estampado tras el color base de la tela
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
        #ifdef USE_MAP
          vec4 ferPrint = texture2D( ${PRINT_UNIFORM}, vPrintUv );
          float ferFabLum = dot(texture2D( map, vMapUv ).rgb, vec3(0.2126, 0.7152, 0.0722));
          vec3 ferPrintCol = ferPrint.rgb * (0.62 + 0.38 * ferFabLum);
          diffuseColor.rgb = mix(diffuseColor.rgb, ferPrintCol, ferPrint.a);
        #endif`,
      );
  };
  // Programa distinto del material interior (sin estampado)
  mat.customProgramCacheKey = () => `ferreira-print-${surface}`;
}

/** Construye el grupo imprimible de una prenda. */
export async function buildGarmentRuntime(g: GarmentConfig, color: string): Promise<GarmentRuntime> {
  const loaded = await loadGarment(g);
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
      side: THREE.FrontSide,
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