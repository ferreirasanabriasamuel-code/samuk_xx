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
        let meshRef: THREE.Mesh | null = null;
        gltf.scene.traverse((o) => {
          if (!meshRef && (o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry) {
            meshRef = o as THREE.Mesh;
          }
        });
        const mesh = meshRef as THREE.Mesh | null;
        if (!mesh) {
          reject(new Error("El GLB no contiene ninguna malla"));
          return;
        }
        mesh.updateMatrixWorld(true);
        const geo = mesh.geometry;
        const position = geo.getAttribute("position").array as Float32Array;
        const normal =
          (geo.getAttribute("normal")?.array as Float32Array | undefined) ??
          new Float32Array(position.length);
        const uvAttr = geo.getAttribute("uv");
        const uv = (uvAttr?.array as Float32Array) ?? new Float32Array((position.length / 3) * 2);
        const indexArr = geo.getIndex()?.array;
        const index = indexArr
          ? new Uint32Array(indexArr)
          : new Uint32Array(position.length / 3).map((_, i) => i);
        const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        const std = mat as THREE.MeshStandardMaterial;
        const fabricMap = std?.map ?? null;
        const fabricNormal = std?.normalMap ?? null;
        resolve({
          gltf,
          position,
          normal,
          uv,
          index,
          fabricMap,
          fabricNormal,
          world: mesh.matrixWorld.clone(),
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
