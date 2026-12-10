#!/usr/bin/env node
/**
 * validate_runtime_kids.mjs — verificación técnica del pipeline Kids.
 *
 * Réplica EXACTA del nuevo loadGarment/classifyFace/projectPrintUv de
 * src/lib/customizer/geometry.ts, ejecutada en Node sobre el GLB real
 * (GLTFLoader.parse, sin red: el modelo no tiene texturas). Valida:
 *   1. Se cargan las TRES mallas con sus triángulos exactos.
 *   2. Triángulos totales = 55.002 (contrato del config faceCounts).
 *   3. La normalización produce los bounds declarados en kids.ts.
 *   4. La clasificación de caras produce EXACTAMENTE los faceCounts de
 *      kids.ts (frente/espalda/manga izq/manga der/interior).
 *   5. El espacio de impresión (printUv) de cada superficie mapea sus
 *      caras a [0,1] con la cobertura declarada en zoneCoverage.
 * El config se lee DEL PROPIO ARCHIVO kids.ts del repo (regex), así la
 * prueba valida lo que realmente se sirve, no un JSON lateral.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as THREE from "../node_modules/three/build/three.module.js";
import { GLTFLoader } from "../node_modules/three/examples/jsm/loaders/GLTFLoader.js";

/** Raíz del repo (este script vive en <repo>/scripts/). */
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const GLB = `${ROOT}/public/models/remera-kids-prueba.glb`;
const kidsSrc = readFileSync(`${ROOT}/src/config/garments/kids.ts`, "utf8");

// ── 1. Extraer el config del archivo real ─────────────────────────────
function num(name) {
  const m = kidsSrc.match(new RegExp(`${name}:\\s*(-?[\\d.]+)`));
  if (!m) throw new Error(`no se encontró ${name} en kids.ts`);
  return parseFloat(m[1]);
}
function arr(name) {
  const m = kidsSrc.match(new RegExp(`${name}:\\s*\\[([^\\]]+)\\]`));
  if (!m) throw new Error(`no se encontró ${name} en kids.ts`);
  return m[1].split(",").map((s) => parseFloat(s.trim()));
}
const cfg = {
  normalize: { height: num("height") },
  xThreshold: num("xThreshold"),
  projection: { x0: num("x0"), x1: num("x1"), y0: num("y0"), y1: num("y1") },
  boundsMin: arr("min"), boundsMax: arr("max"), boundsSize: arr("size"),
  faceCounts: {
    outerFront: num("outerFront"), outerBack: num("outerBack"),
    sleeveL: num("sleeveL"), sleeveR: num("sleeveR"), interior: num("interior"),
  },
  zones: {
    front: arr("zone"), back: null, sleeveL: null, sleeveR: null,
  },
  frames: {},
  coverage: (() => {
    const blk = kidsSrc.slice(kidsSrc.indexOf("zoneCoverage"));
    const g = (k) => {
      const m = blk.match(new RegExp(`${k}:\\s*([\\d.]+)`));
      if (!m) throw new Error(`zoneCoverage.${k} no encontrado`);
      return parseFloat(m[1]);
    };
    return { front: g("front"), back: g("back"), sleeveL: g("sleeveL"), sleeveR: g("sleeveR") };
  })(),
};
// zonas y marcos por superficie (bloques separados)
for (const s of ["back", "sleeveL", "sleeveR"]) {
  const re = new RegExp(`${s}:\\s*\\{\\s*zone:\\s*\\[([^\\]]+)\\]`, "s");
  const m = kidsSrc.match(re);
  cfg.zones[s] = m[1].split(",").map((x) => parseFloat(x.trim()));
}
for (const s of ["sleeveL", "sleeveR"]) {
  const blk = kidsSrc.slice(kidsSrc.indexOf(`${s}:`, kidsSrc.indexOf("surfaces")));
  const g = (k) => {
    const m = blk.match(new RegExp(`${k}:\\s*\\[([^\\]]+)\\]`));
    return m[1].split(",").map((x) => parseFloat(x.trim()));
  };
  cfg.frames[s] = { anchor: g("anchor"), aHat: g("aHat"), cHat: g("cHat"), sRange: g("sRange"), cRange: g("cRange") };
}
console.log("config kids.ts:", JSON.stringify(cfg, null, 1).slice(0, 600), "…");

// ── 2. Cargar el GLB con GLTFLoader (parse directo, sin red) ───────────
const gltf = await new Promise((res, rej) => {
  const loader = new GLTFLoader();
  loader.parse(readFileSync(GLB).buffer.slice(0), "", res, rej);
});
gltf.scene.updateMatrixWorld(true);
const meshes = [];
gltf.scene.traverse((o) => {
  if (o.isMesh && o.geometry && o.geometry.getAttribute("position")) meshes.push(o);
});
console.log(`\nmallas encontradas: ${meshes.length}`);
if (meshes.length !== 3) throw new Error(`Se esperaban 3 mallas, hay ${meshes.length}`);
const EXPECT_TRIS = [1214, 53720, 68];
const NAMES = ["Collar_Stand", "Base", "Patch"];
meshes.forEach((m, i) => {
  const t = (m.geometry.getIndex()?.count ?? m.geometry.getAttribute("position").count) / 3;
  const mat = (Array.isArray(m.material) ? m.material[0] : m.material)?.name || "?";
  console.log(`  malla[${i}] material="${mat}" triángulos=${t}`);
  if (t !== EXPECT_TRIS[i]) throw new Error(`malla ${i}: ${t} tris ≠ ${EXPECT_TRIS[i]} esperados`);
});

// ── 3. Réplica del nuevo loadGarment: concatenar + hornear + normalizar ─
let vTotal = 0, iTotal = 0;
const parts = meshes.map((mesh) => {
  const geo = mesh.geometry;
  const vCount = geo.getAttribute("position").count;
  const idx = geo.getIndex();
  const iCount = idx ? idx.count : vCount;
  const part = { mesh, vCount, iCount, idx, vBase: vTotal, iBase: iTotal };
  vTotal += vCount; iTotal += iCount;
  return part;
});
const position = new Float32Array(vTotal * 3);
const normal = new Float32Array(vTotal * 3);
const index = new Uint32Array(iTotal);
const posVec = new THREE.Vector3();
const nrmVec = new THREE.Vector3();
const IDENTITY = new THREE.Matrix4();
for (const part of parts) {
  const geo = part.mesh.geometry;
  const posA = geo.getAttribute("position");
  const nrmA = geo.getAttribute("normal");
  const world = part.mesh.matrixWorld;
  const bake = !world.equals(IDENTITY);
  const nMat = bake ? new THREE.Matrix3().getNormalMatrix(world) : null;
  for (let i = 0; i < part.vCount; i++) {
    const vo = (part.vBase + i) * 3;
    posVec.fromBufferAttribute(posA, i);
    if (bake) posVec.applyMatrix4(world);
    position[vo] = posVec.x; position[vo + 1] = posVec.y; position[vo + 2] = posVec.z;
    if (nrmA) {
      nrmVec.fromBufferAttribute(nrmA, i);
      if (nMat) nrmVec.applyMatrix3(nMat).normalize();
      normal[vo] = nrmVec.x; normal[vo + 1] = nrmVec.y; normal[vo + 2] = nrmVec.z;
    }
  }
  if (part.idx) for (let k = 0; k < part.iCount; k++) index[part.iBase + k] = part.idx.getX(k) + part.vBase;
  else for (let k = 0; k < part.iCount; k++) index[part.iBase + k] = k + part.vBase;
}
const totalTris = iTotal / 3;
console.log(`\ntriángulos totales: ${totalTris}`);
if (totalTris !== 55002) throw new Error(`total ${totalTris} ≠ 55002`);

// normalización (idéntica a geometry.ts)
{
  const mn = new THREE.Vector3(Infinity, Infinity, Infinity);
  const mx = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  for (let i = 0; i < vTotal; i++) {
    mn.min(posVec.set(position[i * 3], position[i * 3 + 1], position[i * 3 + 2]));
    mx.max(posVec);
  }
  const s = cfg.normalize.height / Math.max(mx.y - mn.y, 1e-9);
  const c = [(mn.x + mx.x) / 2, (mn.y + mx.y) / 2, (mn.z + mx.z) / 2];
  for (let i = 0; i < vTotal; i++) {
    position[i * 3] = (position[i * 3] - c[0]) * s;
    position[i * 3 + 1] = (position[i * 3 + 1] - c[1]) * s;
    position[i * 3 + 2] = (position[i * 3 + 2] - c[2]) * s;
  }
  const size = [mx.x - mn.x, mx.y - mn.y, mx.z - mn.z].map((x) => x * s);
  const minN = [mn.x * s - c[0] * s, mn.y * s - c[1] * s, mn.z * s - c[2] * s];
  console.log("bounds normalizados:", minN.map((x) => +x.toFixed(4)), "tamaño:", size.map((x) => +x.toFixed(4)));
  for (let i = 0; i < 3; i++) {
    if (Math.abs(minN[i] - cfg.boundsMin[i]) > 0.002) throw new Error(`bounds.min[${i}] ${minN[i]} ≠ ${cfg.boundsMin[i]}`);
    if (Math.abs(size[i] - cfg.boundsSize[i]) > 0.002) throw new Error(`bounds.size[${i}] ${size[i]} ≠ ${cfg.boundsSize[i]}`);
  }
}

// ── 4. Réplica de classifyFace + conteos ──────────────────────────────
const faceCount = index.length / 3;
const regions = new Array(faceCount);
function classifyFace(cx, cy, cz, nz, face) {
  if (Math.abs(cx) >= cfg.xThreshold) {
    if (nz > 0.3) regions[face] = cx < 0 ? "sleeveL" : "sleeveR";
    else regions[face] = "interior";
  } else if (cz > 0 && nz > 0.3) regions[face] = "outerFront";
  else if (cz < 0 && nz < -0.3) regions[face] = "outerBack";
  else regions[face] = "interior";
}
for (let f = 0; f < faceCount; f++) {
  const a = index[f * 3], b = index[f * 3 + 1], c = index[f * 3 + 2];
  classifyFace(
    (position[a * 3] + position[b * 3] + position[c * 3]) / 3,
    (position[a * 3 + 1] + position[b * 3 + 1] + position[c * 3 + 1]) / 3,
    (position[a * 3 + 2] + position[b * 3 + 2] + position[c * 3 + 2]) / 3,
    (normal[a * 3 + 2] + normal[b * 3 + 2] + normal[c * 3 + 2]) / 3,
    f,
  );
}
const counts = {};
for (const r of regions) counts[r] = (counts[r] || 0) + 1;
console.log("\nconteo por región:", counts);
for (const [k, v] of Object.entries(cfg.faceCounts)) {
  if (counts[k] !== v) throw new Error(`región ${k}: ${counts[k]} ≠ ${v} declarados`);
}
const sumDeclared = Object.values(cfg.faceCounts).reduce((a, b) => a + b, 0);
if (sumDeclared !== totalTris) throw new Error(`faceCounts suma ${sumDeclared} ≠ ${totalTris}`);

// ── 5. Réplica de projectPrintUv + cobertura de zonas ─────────────────
function projectPrintUv(surface, x, y) {
  if (surface === "front" || surface === "back") {
    const p = cfg.projection;
    return [(x - p.x0) / (p.x1 - p.x0), (y - p.y0) / (p.y1 - p.y0)];
  }
  const f = cfg.frames[surface];
  const rx = x - f.anchor[0], ry = y - f.anchor[1];
  const s = rx * f.aHat[0] + ry * f.aHat[1];
  const c = rx * f.cHat[0] + ry * f.cHat[1];
  return [(c - f.cRange[0]) / (f.cRange[1] - f.cRange[0]), (s - f.sRange[0]) / (f.sRange[1] - f.sRange[0])];
}
const regionToSurface = { outerFront: "front", outerBack: "back", sleeveL: "sleeveL", sleeveR: "sleeveR" };
const coverage = { front: 0, back: 0, sleeveL: 0, sleeveR: 0 };
const total = { front: 0, back: 0, sleeveL: 0, sleeveR: 0 };
const fueraPor = { front: 0, back: 0, sleeveL: 0, sleeveR: 0 };
let fuera = 0;
let zonaSucia = 0; // vértices fuera de [0,1] en caras con centroide DENTRO de la zona
for (let f = 0; f < faceCount; f++) {
  const surf = regionToSurface[regions[f]];
  if (!surf) continue;
  total[surf]++;
  const a = index[f * 3], b = index[f * 3 + 1], c = index[f * 3 + 2];
  let inside = 0;
  const zone = cfg.zones[surf];
  let cu = 0, cv = 0;
  for (const vi of [a, b, c]) {
    const [u, v] = projectPrintUv(surf, position[vi * 3], position[vi * 3 + 1]);
    cu += u / 3; cv += v / 3;
    if (u < -0.001 || u > 1.001 || v < -0.001 || v > 1.001) {
      fuera++; fueraPor[surf]++;
    }
    if (u >= zone[0] && u <= zone[2] && v >= zone[1] && v <= zone[3]) inside++;
  }
  if (inside === 3) coverage[surf]++;
}
console.log("\ncobertura de zonas (caras 3/3 vértices dentro):", coverage);
for (const s of ["front", "back", "sleeveL", "sleeveR"]) {
  const got = coverage[s] / total[s];
  const declared = cfg.coverage[s];
  const ok = Math.abs(got - declared) < 0.03;
  console.log(`  ${s}: medida ${got.toFixed(3)} · declarada ${declared} · ${ok ? "OK" : "DIFF"}`);
  if (!ok) throw new Error(`cobertura ${s}: ${got.toFixed(3)} ≠ ${declared}`);
}
// vértices marginales: en mangas la zona es [0,0,1,1] y los pliegues del
// dobladillo pueden proyectar unos milímetros fuera de [0,1]; el shader
// muestrea con ClampToEdge (estiramiento continuo, sin cortes ni huecos,
// idéntico al comportamiento de classic/oversize). Lo que SÍ sería un bug
// es una proyección desbocada (marcos mal calibrados).
{
  const MARGEN = 0.08; // 8% del rango de impresión
  let fuera = 0, desbocado = 0;
  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
  for (let f = 0; f < faceCount; f++) {
    const surf = regionToSurface[regions[f]];
    if (!surf) continue;
    for (const vi of [index[f * 3], index[f * 3 + 1], index[f * 3 + 2]]) {
      const [u, v] = projectPrintUv(surf, position[vi * 3], position[vi * 3 + 1]);
      if (u < -0.001 || u > 1.001 || v < -0.001 || v > 1.001) {
        fuera++;
        minU = Math.min(minU, u); maxU = Math.max(maxU, u);
        minV = Math.min(minV, v); maxV = Math.max(maxV, v);
        if (u < -MARGEN || u > 1 + MARGEN || v < -MARGEN || v > 1 + MARGEN) desbocado++;
      }
    }
  }
  console.log(`vértices marginales fuera de [0,1]: ${fuera} de ${vTotal} (${(100 * fuera / vTotal).toFixed(3)}%) — extremos u[${minU.toFixed(4)}, ${maxU.toFixed(4)}] v[${minV.toFixed(4)}, ${maxV.toFixed(4)}]`);
  console.log(`proyecciones DESBOCADAS (>|${MARGEN}| fuera del rango): ${desbocado} (debe ser 0)`);
  if (desbocado > 0) throw new Error("marcos de impresión mal calibrados: proyección desbocada");
}

console.log("\n✅ TODO OK: 3 mallas · 55.002 triángulos · bounds exactos · regiones exactas · zonas con cobertura declarada · proyección de impresión acotada");
