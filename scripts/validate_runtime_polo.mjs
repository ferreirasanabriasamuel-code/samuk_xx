#!/usr/bin/env node
/**
 * validate_runtime_polo.mjs — réplica EXACTA del pipeline general de
 * geometry.ts (ruta classic/oversized/polo) para la Camiseta Polo,
 * validando contra el polo.ts SERVIDO en el personalizador:
 *
 *   1. Carga el GLB con GLTFLoader (idéntico al runtime).
 *   2. Concatena TODAS las mallas (la Polo es 1, nodo identidad).
 *   3. Clasifica caras con classifyFace (misma fórmula).
 *   4. Verifica faceCounts/bounds/proyección declarados en el config.
 *   5. Comprueba cobertura de zonas por superficie (≥ 0.85) y que la
 *      proyección printUv de cada superficie esté acotada en [0,1].
 *
 * Rutas relativas al repo (portable a cualquier clon).
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "..");
const GLB = path.join(REPO, "public/models/camiseta-polo.glb");

// three desde node_modules del repo (import dinámico con ruta absoluta)
// Shim mínimo de navegador para GLTFLoader (ProgressEvent/fetch/data URI).
globalThis.ProgressEvent ??= class ProgressEvent extends Event {
  constructor(type, props = {}) {
    super(type);
    Object.assign(this, { lengthComputable: false, loaded: 0, total: 0, ...props });
  }
};
globalThis.self ??= globalThis;
const THREE_URL = path.join(REPO, "node_modules/three/build/three.module.js");
const LOADER_URL = path.join(REPO, "node_modules/three/examples/jsm/loaders/GLTFLoader.js");

const THREE = await import(`file://${THREE_URL}`);
const { GLTFLoader } = await import(`file://${LOADER_URL}`);

// ── config servido: polo.ts (extraído con regex del archivo TS) ──────────
const ts = readFileSync(path.join(REPO, "src/config/garments/polo.ts"), "utf8");
const num = (key) => {
  const m = ts.match(new RegExp(`${key}:\\s*([\\-0-9.]+)`));
  if (!m) throw new Error(`no se encontró ${key} en polo.ts`);
  return parseFloat(m[1]);
};
const tuple = (key) => {
  const m = ts.match(new RegExp(`${key}:\\s*\\[\\s*([\\-0-9.]+)\\s*,\\s*([\\-0-9.]+)\\s*\\]`));
  if (!m) throw new Error(`no se encontró ${key} en polo.ts`);
  return [parseFloat(m[1]), parseFloat(m[2])];
};
const quad = (key) => {
  const m = ts.match(new RegExp(`${key}:\\s*\\[\\s*([\\-0-9.]+)\\s*,\\s*([\\-0-9.]+)\\s*,\\s*([\\-0-9.]+)\\s*,\\s*([\\-0-9.]+)\\s*\\]`));
  if (!m) throw new Error(`no se encontró ${key} en polo.ts`);
  return [1, 2, 3, 4].map((i) => parseFloat(m[i]));
};
const g = {
  xThreshold: num("xThreshold"),
  projection: { x0: num("x0"), x1: num("x1"), y0: num("y0"), y1: num("y1") },
  frameL: {
    anchor: tuple("anchor"),
    aHat: tuple("aHat"),
    cHat: tuple("cHat"),
    sRange: tuple("sRange"),
    cRange: tuple("cRange"),
  },
  frameR: {
    anchor: tuple("anchor"),
    aHat: tuple("aHat"),
    cHat: tuple("cHat"),
    sRange: tuple("sRange"),
    cRange: tuple("cRange"),
  },
};
// sRange de la manga DERECHA: segunda ocurrencia (tuples toman la primera)
const tuplesOf = (key) => [...ts.matchAll(new RegExp(`${key}:\\s*\\[\\s*([\\-0-9.]+)\\s*,\\s*([\\-0-9.]+)\\s*\\]`, "g"))].map((m) => [parseFloat(m[1]), parseFloat(m[2])]);
const anchors = tuplesOf("anchor");
g.frameR = {
  anchor: anchors[anchors.length - 1],
  aHat: tuplesOf("aHat").slice(-1)[0],
  cHat: tuplesOf("cHat").slice(-1)[0],
  sRange: tuplesOf("sRange").slice(-1)[0],
  cRange: tuplesOf("cRange").slice(-1)[0],
};
const faceCounts = {
  outerFront: num("outerFront"),
  outerBack: num("outerBack"),
  sleeveL: num("sleeveL"),
  sleeveR: num("sleeveR"),
  interior: num("interior"),
};
// zonas de mangas y frente/espalda del TS (cuaternas [u0,v0,u1,v1])
const zoneSL = [0, 0, 1, 1];
const zoneSR = [0, 0, 1, 1];
const quads = [...ts.matchAll(/zone:\s*\[\s*([\-0-9.]+)\s*,\s*([\-0-9.]+)\s*,\s*([\-0-9.]+)\s*,\s*([\-0-9.]+)\s*\]/g)].map((m) => m.slice(1).map(parseFloat));
const zoneF = quads[0];
const zoneB = quads[1];

console.log("config servido → xThreshold:", g.xThreshold, "| proyección:", g.projection);

// ── 1. carga GLB (idéntico al runtime) ──────────────────────────────────
const { Blob, URL: URL$ } = globalThis;
const buf = readFileSync(GLB);
const blob = new Blob([buf], { type: "model/gltf-binary" });
const url = URL$.createObjectURL(blob);
const loader = new GLTFLoader();
const gltf = await new Promise((resolve, reject) => loader.load(url, resolve, undefined, reject));
URL$.revokeObjectURL(url);
gltf.scene.updateMatrixWorld(true);

const meshes = [];
gltf.scene.traverse((o) => {
  const m = o;
  if (m.isMesh && m.geometry?.getAttribute("position")) meshes.push(m);
});
console.log("mallas:", meshes.length);

// ── 2. concatenación (réplica de loadGarment) ───────────────────────────
let vTotal = 0, iTotal = 0;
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
const index = new Uint32Array(iTotal);
for (const part of parts) {
  const geo = part.mesh.geometry;
  const posA = geo.getAttribute("position");
  const nrmA = geo.getAttribute("normal");
  const idx = geo.getIndex();
  const world = part.mesh.matrixWorld;
  const bake = !world.equals(new THREE.Matrix4());
  const nMat = bake ? new THREE.Matrix3().getNormalMatrix(world) : null;
  const posVec = new THREE.Vector3();
  const nrmVec = new THREE.Vector3();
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
  if (idx) {
    for (let k = 0; k < part.iCount; k++) index[part.iBase + k] = idx.getX(k) + part.vBase;
  } else {
    for (let k = 0; k < part.iCount; k++) index[part.iBase + k] = k + part.vBase;
  }
}
console.log("triángulos:", iTotal / 3, "| vértices:", vTotal);

// texturas de tela (primera con map)
let fabricMap = null, fabricNormal = null;
for (const mesh of meshes) {
  const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  const std = mat;
  if (std?.map) { fabricMap = std.map; fabricNormal = std.normalMap ?? null; break; }
}
console.log("texturas de tela:", fabricMap ? "sí (diffuse" + (fabricNormal ? " + normal" : "") + ")" : "NO");

// ── 3. clasificación (classifyFace exacto) ──────────────────────────────
const faceCount = index.length / 3;
const regions = new Array(faceCount);
for (let f = 0; f < faceCount; f++) {
  const a = index[f * 3], b = index[f * 3 + 1], c = index[f * 3 + 2];
  const cx = (position[a * 3] + position[b * 3] + position[c * 3]) / 3;
  const cz = (position[a * 3 + 2] + position[b * 3 + 2] + position[c * 3 + 2]) / 3;
  const nz = (normal[a * 3 + 2] + normal[b * 3 + 2] + normal[c * 3 + 2]) / 3;
  if (Math.abs(cx) >= g.xThreshold) {
    if (nz > 0.3) regions[f] = cx < 0 ? "sleeveL" : "sleeveR";
    else regions[f] = "interior";
  } else if (cz > 0 && nz > 0.3) {
    regions[f] = "outerFront";
  } else if (cz < 0 && nz < -0.3) {
    regions[f] = "outerBack";
  } else {
    regions[f] = "interior";
  }
}
const counts = {};
for (const r of regions) counts[r] = (counts[r] ?? 0) + 1;
console.log("regiones runtime:", counts);

let failures = 0;
const expect = (label, got, want, tol = 0) => {
  const ok = typeof got === "number" && Math.abs(got - want) <= tol;
  if (!ok) failures++;
  console.log(`${ok ? "✓" : "✗"} ${label}: ${got} (esperado ${want})`);
};
expect("triángulos", iTotal / 3, faceCounts.outerFront + faceCounts.outerBack + faceCounts.sleeveL + faceCounts.sleeveR + faceCounts.interior);
expect("regiones outerFront", counts.outerFront ?? 0, faceCounts.outerFront);
expect("regiones outerBack", counts.outerBack ?? 0, faceCounts.outerBack);
expect("regiones sleeveL", counts.sleeveL ?? 0, faceCounts.sleeveL);
expect("regiones sleeveR", counts.sleeveR ?? 0, faceCounts.sleeveR);
expect("regiones interior", counts.interior ?? 0, faceCounts.interior);

// bbox real vs declarado
const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
for (let i = 0; i < vTotal; i++) {
  for (let k = 0; k < 3; k++) {
    const val = position[i * 3 + k];
    if (val < mn[k]) mn[k] = val;
    if (val > mx[k]) mx[k] = val;
  }
}
const tsBounds = ts.match(/bounds:\s*{\s*min:\s*\[([^\]]+)\][^}]*max:\s*\[([^\]]+)\]/s);
const wantMin = tsBounds[1].split(",").map((s) => parseFloat(s.trim()));
const wantMax = tsBounds[2].split(",").map((s) => parseFloat(s.trim()));
expect("bbox min[0]", +mn[0].toFixed(4), wantMin[0], 0.0011);
expect("bbox min[1]", +mn[1].toFixed(4), wantMin[1], 0.0011);
expect("bbox min[2]", +mn[2].toFixed(4), wantMin[2], 0.0011);
expect("bbox max[0]", +mx[0].toFixed(4), wantMax[0], 0.0011);
expect("bbox max[1]", +mx[1].toFixed(4), wantMax[1], 0.0011);
expect("bbox max[2]", +mx[2].toFixed(4), wantMax[2], 0.0011);

// ── 4. cobertura de zonas + proyección acotada (projectPrintUv exacto) ──
const projectPrintUv = (surface, x, y) => {
  if (surface === "front" || surface === "back") {
    const { x0, x1, y0, y1 } = g.projection;
    return [(x - x0) / (x1 - x0), (y - y0) / (y1 - y0)];
  }
  const f = surface === "sleeveL" ? g.frameL : g.frameR;
  const rx = x - f.anchor[0], ry = y - f.anchor[1];
  const s = rx * f.aHat[0] + ry * f.aHat[1];
  const c = rx * f.cHat[0] + ry * f.cHat[1];
  const cRange = Math.max(f.cRange[1] - f.cRange[0], 1e-6);
  const sRange = Math.max(f.sRange[1] - f.sRange[0], 1e-6);
  return [(c - f.cRange[0]) / cRange, (s - f.sRange[0]) / sRange];
};
const surfaceRegion = { front: "outerFront", back: "outerBack", sleeveL: "sleeveL", sleeveR: "sleeveR" };
for (const [surface, region] of Object.entries(surfaceRegion)) {
  const zone = surface === "front" ? zoneF : surface === "back" ? zoneB : surface === "sleeveL" ? zoneSL : zoneSR;
  let inside = 0, total = 0, out = 0;
  for (let f = 0; f < faceCount; f++) {
    if (regions[f] !== region) continue;
    total++;
    const a = index[f * 3], b = index[f * 3 + 1], c = index[f * 3 + 2];
    const cx = (position[a * 3] + position[b * 3] + position[c * 3]) / 3;
    const cy = (position[a * 3 + 1] + position[b * 3 + 1] + position[c * 3 + 1]) / 3;
    const [u, v] = projectPrintUv(surface, cx, cy);
    if (u < -0.001 || u > 1.001 || v < -0.001 || v > 1.001) out++;
    if (u >= zone[0] && u <= zone[2] && v >= zone[1] && v <= zone[3]) inside++;
  }
  const cov = inside / Math.max(total, 1);
  const ok = cov >= 0.85 && out === 0;
  if (!ok) failures++;
  console.log(`${ok ? "✓" : "✗"} ${surface}: cobertura ${cov.toFixed(3)} (≥0.85) · proyección fuera de [0,1]: ${out}`);
}

console.log(failures === 0 ? "\nTODO OK ✓" : `\nFALLOS: ${failures}`);
process.exit(failures === 0 ? 0 : 1);

