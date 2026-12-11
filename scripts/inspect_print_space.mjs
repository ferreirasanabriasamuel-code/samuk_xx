#!/usr/bin/env node
/**
 * inspect_print_space.mjs — Auditoría del espacio de impresión de los 4 GLB.
 *
 * Replica EXACTAMENTE la pipeline del personalizador (geometry.ts):
 *  · hornea transformaciones de nodo, normaliza Kids (altura 1.32),
 *  · clasifica caras por región (xThreshold + nz),
 *  · proyecta cada vértice a su espacio de impresión printUv,
 * y mide contra la malla REAL:
 *  1. cobertura del espacio [0,1]² por superficie (mapa 40×40),
 *  2. extensión u/v donde hay geometría (límites físicos),
 *  3. anisotropía real de las mangas (cSpan vs sSpan) y la deformación
 *     de un diseño cuadrado con k=1 (bug) y con k=cSpan/sSpan (corrección),
 *  4. verificación de los marcos (rangos a/c medidos vs config).
 *
 * Uso: node scripts/inspect_print_space.mjs
 */
import { readFileSync } from "node:fs";

/* ---------- configs (copia de src/config/garments) ---------- */
const garments = {
  classic: {
    model: "public/models/remera-clasica.glb",
    xThreshold: 0.5199,
    projection: { x0: -0.8659, x1: 0.8665, y0: -0.9577, y1: 0.9467 },
    surfaces: {
      sleeveL: { frame: { anchor: [-0.69516, 0.07668], aHat: [0.19509, 0.98079], cHat: [-0.98079, 0.19509], sRange: [0, 0.74014], cRange: [-0.15157, 0.18739] } },
      sleeveR: { frame: { anchor: [0.69787, 0.0797], aHat: [-0.19416, 0.98097], cHat: [0.98097, 0.19416], sRange: [0, 0.74694], cRange: [-0.15308, 0.18582] } },
    },
  },
  oversized: {
    model: "public/models/remera-oversize.glb",
    xThreshold: 0.5203,
    projection: { x0: -0.8663, x1: 0.8671, y0: -0.9466, y1: 0.9455 },
    surfaces: {
      sleeveL: { frame: { anchor: [-0.68776, -0.26004], aHat: [0.14261, 0.98978], cHat: [-0.98978, 0.14261], sRange: [0, 0.97401], cRange: [-0.16066, 0.19823] } },
      sleeveR: { frame: { anchor: [0.68437, -0.26016], aHat: [-0.13359, 0.99104], cHat: [0.99104, 0.13359], sRange: [0, 0.96244], cRange: [-0.1557, 0.20102] } },
    },
  },
  polo: {
    model: "public/models/camiseta-polo.glb",
    xThreshold: 0.47,
    projection: { x0: -0.722, x1: 0.7229, y0: -0.943, y1: 0.9506 },
    surfaces: {
      sleeveL: { frame: { anchor: [-0.56546, 0.05613], aHat: [0.08632, 0.99627], cHat: [-0.99627, 0.08632], sRange: [-0.01094, 0.62231], cRange: [-0.08689, 0.15303] } },
      sleeveR: { frame: { anchor: [0.57941, 0.05932], aHat: [-0.08289, 0.99656], cHat: [0.99656, 0.08289], sRange: [-0.01288, 0.61802], cRange: [-0.10394, 0.13953] } },
    },
  },
  kids: {
    model: "public/models/remera-kids-prueba.glb",
    normalize: { height: 1.32 },
    xThreshold: 0.4443,
    projection: { x0: -0.7028, x1: 0.7028, y0: -0.66, y1: 0.66 },
    surfaces: {
      sleeveL: { frame: { anchor: [-0.47953, -0.02255], aHat: [0.04649, 0.99892], cHat: [-0.99892, 0.04649], sRange: [-0.03274, 0.50674], cRange: [-0.03392, 0.22529] } },
      sleeveR: { frame: { anchor: [0.47936, -0.03475], aHat: [-0.04963, 0.99877], cHat: [0.99877, 0.04963], sRange: [-0.03352, 0.51081], cRange: [-0.03333, 0.22567] } },
    },
  },
};

/* ---------- parseo GLB ---------- */
function parseGLB(path) {
  const buf = readFileSync(path);
  const magic = buf.readUInt32LE(0);
  const length = buf.readUInt32LE(8);
  if (magic !== 0x46546c67) throw new Error("No es GLB");
  let offset = 12;
  let json = null;
  let bin = null;
  while (offset < length) {
    const chunkLength = buf.readUInt32LE(offset);
    const chunkType = buf.readUInt32LE(offset + 4);
    const dataStart = offset + 8;
    if (chunkType === 0x4e4f534a) json = JSON.parse(buf.slice(dataStart, dataStart + chunkLength).toString("utf8"));
    else if (chunkType === 0x004e4942) bin = buf.slice(dataStart, dataStart + chunkLength);
    offset = dataStart + chunkLength + ((4 - (chunkLength % 4)) % 4);
  }
  return { json, bin };
}
const COMP_SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const CT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function readAccessor(gltf, bin, ai) {
  const acc = gltf.accessors[ai];
  const bv = gltf.bufferViews[acc.bufferView];
  const base = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const stride = bv.byteStride || 0;
  const n = acc.count;
  const nc = NC[acc.type];
  const T = CT[acc.componentType];
  const cs = COMP_SIZE[acc.componentType];
  const out = new Float64Array(n * nc);
  if (stride === 0) {
    const view = new T(bin.buffer, bin.byteOffset + base, n * nc);
    for (let i = 0; i < n * nc; i++) out[i] = view[i];
  } else {
    for (let i = 0; i < n; i++) {
      const off = bin.byteOffset + base + i * stride;
      for (let c = 0; c < nc; c++) out[i * nc + c] = new T(bin.buffer, off + c * cs, 1)[0];
    }
  }
  return { data: out, count: n, nc };
}

/* ---------- matrices ---------- */
function quatToMat4(q, s, t) {
  const [x, y, z, w] = q;
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2;
  const wx = w * x2, wy = w * y2, wz = w * z2;
  return [
    (1 - (yy + zz)) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0,
    (xy - wz) * s[1], (1 - (xx + zz)) * s[1], (yz + wx) * s[1], 0,
    (xz + wy) * s[2], (yz - wx) * s[2], (1 - (xx + yy)) * s[2], 0,
    t[0], t[1], t[2], 1,
  ];
}
function mat4Mul(a, b) {
  const out = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let v = 0;
    for (let k = 0; k < 4; k++) v += a[k * 4 + r] * b[c * 4 + k];
    out[c * 4 + r] = v;
  }
  return out;
}
function applyMat4(m, p) {
  return [
    m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
    m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
    m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
  ];
}
function applyMat3(m, p) {
  return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]];
}
function normalMat3(m) {
  // Los GLB del proyecto usan nodos TRS con escala uniforme: la matriz de
  // normales ES la parte de rotación (columnas de la 3×3 superior,
  // normalizadas). Así se evita la fórmula general inverse-transpose.
  const norm = (x, y, z) => {
    const l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l];
  };
  const c0 = norm(m[0], m[1], m[2]);
  const c1 = norm(m[4], m[5], m[6]);
  const c2 = norm(m[8], m[9], m[10]);
  return [c0[0], c0[1], c0[2], 0, c1[0], c1[1], c1[2], 0, c2[0], c2[1], c2[2], 0];
}

/* ---------- carga con horneado (como loadGarment) ---------- */
function loadGeometry(cfg) {
  const { json: g, bin } = parseGLB(cfg.model);
  const pos = [];
  const nrm = [];
  const idx = [];
  const walk = (node, parent, ni) => {
    const local = node.matrix ? node.matrix.slice() : quatToMat4(node.rotation || [0, 0, 0, 1], node.scale || [1, 1, 1], node.translation || [0, 0, 0]);
    const world = parent ? mat4Mul(parent, local) : local;
    if (node.mesh !== undefined) {
      const mesh = g.meshes[node.mesh];
      for (const prim of mesh.primitives) {
        if (prim.mode !== undefined && prim.mode !== 4) continue;
        const P = readAccessor(g, bin, prim.attributes.POSITION);
        const N = prim.attributes.NORMAL !== undefined ? readAccessor(g, bin, prim.attributes.NORMAL) : null;
        const nMat = normalMat3(world);
        const vBase = pos.length / 3;
        for (let i = 0; i < P.count; i++) {
          const p = applyMat4(world, [P.data[i * 3], P.data[i * 3 + 1], P.data[i * 3 + 2]]);
          pos.push(p[0], p[1], p[2]);
          if (N) {
            const nv = applyMat3(nMat, [N.data[i * 3], N.data[i * 3 + 1], N.data[i * 3 + 2]]);
            const l = Math.hypot(nv[0], nv[1], nv[2]) || 1;
            nrm.push(nv[0] / l, nv[1] / l, nv[2] / l);
          } else nrm.push(0, 0, 1);
        }
        if (prim.indices !== undefined) {
          const I = readAccessor(g, bin, prim.indices);
          for (let k = 0; k < I.count; k++) idx.push(I.data[k] + vBase);
        } else {
          for (let k = 0; k < P.count; k++) idx.push(k + vBase);
        }
      }
    }
    for (const c of node.children || []) walk(g.nodes[c], world);
  };
  for (const sn of g.scenes[g.scene || 0].nodes) walk(g.nodes[sn], null);

  if (cfg.normalize?.height) {
    let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pos.length / 3; i++) for (let k = 0; k < 3; k++) {
      mn[k] = Math.min(mn[k], pos[i * 3 + k]);
      mx[k] = Math.max(mx[k], pos[i * 3 + k]);
    }
    const s = cfg.normalize.height / Math.max(mx[1] - mn[1], 1e-9);
    const c = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2];
    for (let i = 0; i < pos.length / 3; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = (pos[i * 3 + k] - c[k]) * s;
  }
  return { pos: new Float64Array(pos), nrm: new Float64Array(nrm), idx: new Uint32Array(idx) };
}

/* ---------- proyección idéntica a geometry.ts ---------- */
function projectPrintUv(cfg, surface, x, y) {
  if (surface === "front" || surface === "back") {
    const { x0, x1, y0, y1 } = cfg.projection;
    return [(x - x0) / (x1 - x0), (y - y0) / (y1 - y0)];
  }
  const f = cfg.surfaces[surface].frame;
  const rx = x - f.anchor[0];
  const ry = y - f.anchor[1];
  const s = rx * f.aHat[0] + ry * f.aHat[1];
  const c = rx * f.cHat[0] + ry * f.cHat[1];
  const cSpan = f.cRange[1] - f.cRange[0];
  const sSpan = f.sRange[1] - f.sRange[0];
  return [(c - f.cRange[0]) / cSpan, (s - f.sRange[0]) / sSpan];
}

function classify(cfg, cx, cz, nz) {
  if (Math.abs(cx) >= cfg.xThreshold) {
    if (nz > 0.3) return cx < 0 ? "sleeveL" : "sleeveR";
    return "interior";
  }
  if (cz > 0 && nz > 0.3) return "outerFront";
  if (cz < 0 && nz < -0.3) return "outerBack";
  return "interior";
}

/* ---------- cobertura: rasteriza triángulos en celdas ---------- */
const GRID = 40;
function coverageMap(cfg, surface, geo) {
  const { pos, nrm, idx } = geo;
  const counts = new Float64Array(GRID * GRID);
  const faceCount = idx.length / 3;
  for (let f = 0; f < faceCount; f++) {
    const a = idx[f * 3], b = idx[f * 3 + 1], c = idx[f * 3 + 2];
    const cx = (pos[a * 3] + pos[b * 3] + pos[c * 3]) / 3;
    const cz = (pos[a * 3 + 2] + pos[b * 3 + 2] + pos[c * 3 + 2]) / 3;
    const nz = (nrm[a * 3 + 2] + nrm[b * 3 + 2] + nrm[c * 3 + 2]) / 3;
    if (classify(cfg, cx, cz, nz) !== surface && !(surface === "front" && classify(cfg, cx, cz, nz) === "outerFront") && !(surface === "back" && classify(cfg, cx, cz, nz) === "outerBack")) continue;
    const uv = [[0, 0], [0, 0], [0, 0]];
    const vs = [a, b, c];
    for (let k = 0; k < 3; k++) {
      const p = projectPrintUv(cfg, surface, pos[vs[k] * 3], pos[vs[k] * 3 + 1]);
      uv[k] = p;
    }
    // bbox del triángulo en celdas
    const u0 = Math.min(uv[0][0], uv[1][0], uv[2][0]), u1 = Math.max(uv[0][0], uv[1][0], uv[2][0]);
    const v0 = Math.min(uv[0][1], uv[1][1], uv[2][1]), v1 = Math.max(uv[0][1], uv[1][1], uv[2][1]);
    const i0 = Math.max(0, Math.floor(u0 * GRID)), i1 = Math.min(GRID - 1, Math.floor(u1 * GRID));
    const j0 = Math.max(0, Math.floor((1 - v1) * GRID)), j1 = Math.min(GRID - 1, Math.floor((1 - v0) * GRID));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      // centro de celda en uv
      const pu = (i + 0.5) / GRID;
      const pv = 1 - (j + 0.5) / GRID;
      // punto en triángulo (barycentric)
      const d = (uv[1][0] - uv[0][0]) * (uv[2][1] - uv[0][1]) - (uv[2][0] - uv[0][0]) * (uv[1][1] - uv[0][1]);
      if (Math.abs(d) < 1e-12) continue;
      const w1 = ((pu - uv[0][0]) * (uv[2][1] - uv[0][1]) - (uv[2][0] - uv[0][0]) * (pv - uv[0][1])) / d;
      const w2 = ((uv[1][0] - uv[0][0]) * (pv - uv[0][1]) - (pu - uv[0][0]) * (uv[1][1] - uv[0][1])) / d;
      const w0 = 1 - w1 - w2;
      if (w0 >= -0.05 && w1 >= -0.05 && w2 >= -0.05) counts[j * GRID + i] += 1;
    }
  }
  return counts;
}

function rowColProfile(counts) {
  // cobertura por columna (u) y fila (v)
  const col = new Float64Array(GRID);
  const row = new Float64Array(GRID);
  for (let i = 0; i < GRID; i++) for (let j = 0; j < GRID; j++) {
    col[i] += counts[j * GRID + i];
    row[j] += counts[j * GRID + i];
  }
  const tot = col.reduce((a, b) => a + b, 0) || 1;
  return { col: Array.from(col, (c) => c / tot), row: Array.from(row, (r) => r / tot), total: tot };
}

function extents(profile, frac) {
  // rango contiguo donde la densidad ≥ frac del promedio
  const avg = 1 / GRID;
  let u0 = -1, u1 = -1;
  for (let i = 0; i < GRID; i++) if (profile.col[i] >= avg * frac) { if (u0 < 0) u0 = i; u1 = i; }
  let v0 = -1, v1 = -1;
  for (let j = 0; j < GRID; j++) if (profile.row[j] >= avg * frac) { if (v0 < 0) v0 = j; v1 = j; }
  return { u: [u0 / GRID, (u1 + 1) / GRID], v: [1 - (v1 + 1) / GRID, 1 - v0 / GRID] };
}

/* ---------- mangas: rangos a/c medidos y anisotropía ---------- */
function sleeveFrameCheck(cfg, surface, geo) {
  const f = cfg.surfaces[surface].frame;
  const { pos, nrm, idx } = geo;
  let aMin = Infinity, aMax = -Infinity, cMin = Infinity, cMax = -Infinity;
  const faceCount = idx.length / 3;
  for (let fidx = 0; fidx < faceCount; fidx++) {
    const a = idx[fidx * 3], b = idx[fidx * 3 + 1], c = idx[fidx * 3 + 2];
    const cx = (pos[a * 3] + pos[b * 3] + pos[c * 3]) / 3;
    const cz = (pos[a * 3 + 2] + pos[b * 3 + 2] + pos[c * 3 + 2]) / 3;
    const nz = (nrm[a * 3 + 2] + nrm[b * 3 + 2] + nrm[c * 3 + 2]) / 3;
    if (classify(cfg, cx, cz, nz) !== surface) continue;
    for (const vi of [a, b, c]) {
      const rx = pos[vi * 3] - f.anchor[0];
      const ry = pos[vi * 3 + 1] - f.anchor[1];
      const s = rx * f.aHat[0] + ry * f.aHat[1];
      const c2 = rx * f.cHat[0] + ry * f.cHat[1];
      aMin = Math.min(aMin, s); aMax = Math.max(aMax, s);
      cMin = Math.min(cMin, c2); cMax = Math.max(cMax, c2);
    }
  }
  const cSpan = f.cRange[1] - f.cRange[0];
  const sSpan = f.sRange[1] - f.sRange[0];
  return {
    measured: { a: [aMin, aMax], c: [cMin, cMax] },
    config: { sRange: f.sRange, cRange: f.cRange },
    k: cSpan / sSpan,
    stretchFactor: sSpan / cSpan,
  };
}

/* ---------- main ---------- */
const OUT = [];
const log = (s) => OUT.push(s);

for (const [id, cfg] of Object.entries(garments)) {
  log("");
  log("=".repeat(78));
  log(`PRENDA: ${id}  (${cfg.model})`);
  log("=".repeat(78));
  const geo = loadGeometry(cfg);
  log(`vértices: ${geo.pos.length / 3} · triángulos: ${geo.idx.length / 3}`);

  for (const surface of ["front", "back", "sleeveL", "sleeveR"]) {
    const counts = coverageMap(cfg, surface, geo);
    const profile = rowColProfile(counts);
    const covered = Array.from(counts).filter((c) => c > 0).length;
    const e90 = extents(profile, 0.9);
    const e30 = extents(profile, 0.3);
    const any = extents(profile, 0.01);
    log("");
    log(`--- ${surface} ---`);
    log(`celdas cubiertas del [0,1]²: ${covered}/${GRID * GRID} (${((covered / (GRID * GRID)) * 100).toFixed(1)}%)`);
    log(`extensión con densidad ≥90% del promedio: u [${e90.u[0].toFixed(3)}, ${e90.u[1].toFixed(3)}] · v [${e90.v[0].toFixed(3)}, ${e90.v[1].toFixed(3)}]`);
    log(`extensión con densidad ≥30%:            u [${e30.u[0].toFixed(3)}, ${e30.u[1].toFixed(3)}] · v [${e30.v[0].toFixed(3)}, ${e30.v[1].toFixed(3)}]`);
    log(`extensión con cualquier geometría:      u [${any.u[0].toFixed(3)}, ${any.u[1].toFixed(3)}] · v [${any.v[0].toFixed(3)}, ${any.v[1].toFixed(3)}]`);
    if (surface.startsWith("sleeve")) {
      const fc = sleeveFrameCheck(cfg, surface, geo);
      log(`marco medido en malla: a [${fc.measured.a[0].toFixed(4)}, ${fc.measured.a[1].toFixed(4)}] · c [${fc.measured.c[0].toFixed(4)}, ${fc.measured.c[1].toFixed(4)}]`);
      log(`marco del config:      s ${fc.config.sRange.map((x) => x.toFixed(4)).join("..")} · c ${fc.config.cRange.map((x) => x.toFixed(4)).join("..")}`);
      log(`cSpan=${(fc.config.cRange[1] - fc.config.cRange[0]).toFixed(4)} · sSpan=${(fc.config.sRange[1] - fc.config.sRange[0]).toFixed(4)}`);
      log(`FACTOR DE DEFORMACIÓN con k=1 (código actual): ${fc.stretchFactor.toFixed(2)}× — un diseño cuadrado se estira ese factor a lo largo de la manga`);
      log(`k correcto (cSpan/sSpan): ${fc.k.toFixed(4)}`);
      // prueba empírica: cuadrado [0.4..0.6]×[0.45..0.65] → físico con k=1 y k=correcto
      const du = 0.2;
      const dv = 0.2;
      const cSpan = fc.config.cRange[1] - fc.config.cRange[0];
      const sSpan = fc.config.sRange[1] - fc.config.sRange[0];
      log(`cuadrado Δu=Δv=0.2 en print-space → físico: ancho=${(du * cSpan).toFixed(4)} · alto=${(dv * sSpan).toFixed(4)}  (k=1: ${(dv * sSpan / (du * cSpan)).toFixed(2)}:1 vertical)`);
    }
  }
}
console.log(OUT.join("\n"));
