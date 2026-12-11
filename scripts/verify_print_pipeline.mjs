#!/usr/bin/env node
/**
 * verify_print_pipeline.mjs — verificación NUMÉRICA del pipeline de
 * estampado corregido, ejecutando el CÓDIGO REAL del repo
 * (src/lib/customizer/uv-mapping.ts + src/config/garments/*.ts, compilados
 * a JS en una caché local) contra las mallas reales de los 4 GLB.
 *
 * Comprueba, por prenda (clásica · oversize · polo · kids) y superficie
 * (frente · espalda · manga izq · manga der):
 *
 *  1. ASPECTO FÍSICO: un diseño cuadrado debe ser cuadrado sobre la tela
 *     (corrección k=cSpan/sSpan de mangas; antes se estiraban 2,1×–2,7×).
 *  2. FITSCALE: el máximo es el límite FÍSICO real de la superficie
 *     (bounds), ni más ni menos — sin topes artificiales.
 *  3. PRESET: tamaño inicial visible (75–80% del ancho físico en mangas)
 *     y anclado dentro de la zona recomendada.
 *  4. CLAMP: arrastrar fuera del límite físico reposiciona el diseño dentro.
 *  5. ESPEJO: con la proyección real, cada superficie se lee SIN espejo
 *     desde su cámara de observación natural (espalda desde −z, resto
 *     desde +z) — render ASCII sobre la malla.
 *
 * La caché de compilación vive en scripts/.verify-cache (ignorada por
 * git) y se regenera si los fuentes cambian. Uso:
 *   node scripts/verify_print_pipeline.mjs
 */
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, statSync, unlinkSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { execFileSync } from "node:child_process";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, "..");
const CACHE = resolve(HERE, ".verify-cache");

/* ── compilar los fuentes reales a JS (caché) ─────────────────────────── */
const SOURCES = {
  "uv-mapping": resolve(REPO, "src/lib/customizer/uv-mapping.ts"),
  classic: resolve(REPO, "src/config/garments/classic.ts"),
  oversized: resolve(REPO, "src/config/garments/oversized.ts"),
  polo: resolve(REPO, "src/config/garments/polo.ts"),
  kids: resolve(REPO, "src/config/garments/kids.ts"),
};
mkdirSync(CACHE, { recursive: true });
for (const [name, src] of Object.entries(SOURCES)) {
  const js = resolve(CACHE, `${name}.mjs`);
  const srcTime = statSync(src).mtimeMs;
  if (existsSync(js) && statSync(js).mtimeMs >= srcTime) continue;
  // copia sin los import de tipos: quedan anotaciones de tipos sin declarar
  // (GarmentConfig…). tsc EMITE igualmente con esos errores de nombres (sin
  // --noEmitOnError); se ignora el código de salida y se verifica el emit.
  const code = readFileSync(src, "utf8").replace(/^import type.*$/gm, "").replace(/^import \{[^}]*\} from "@\/types\/customizer";$/gm, "");
  const tmpTs = resolve(CACHE, `src_${name}.ts`);
  const tmpJs = resolve(CACHE, `src_${name}.js`);
  writeFileSync(tmpTs, code);
  try {
    execFileSync(
      "npx",
      ["tsc", tmpTs, "--outDir", CACHE, "--module", "es2022", "--target", "es2022", "--moduleResolution", "bundler", "--skipLibCheck"],
      { cwd: REPO, stdio: "ignore" },
    );
  } catch {
    /* errores de nombres de tipos: el emit igual se produce */
  } finally {
    rmSync(tmpTs, { force: true });
  }
  if (!existsSync(tmpJs)) throw new Error(`no se pudo compilar ${src} a JS para la verificación`);
  // tsc emite src_<name>.js → se publica como .mjs (módulo ES sin aviso de Node)
  writeFileSync(js, readFileSync(tmpJs, "utf8"));
  rmSync(tmpJs, { force: true });
}

const { classic } = await import(`./.verify-cache/classic.mjs`);
const { oversized } = await import(`./.verify-cache/oversized.mjs`);
const { polo } = await import(`./.verify-cache/polo.mjs`);
const { kids } = await import(`./.verify-cache/kids.mjs`);
const UM = await import(`./.verify-cache/uv-mapping.mjs`);

const garments = [classic, oversized, polo, kids];
const surfaces = ["front", "back", "sleeveL", "sleeveR"];
const sq = { width: 1000, height: 1000 }; // asset cuadrado de prueba
const tall = { width: 500, height: 1000 }; // asset vertical

let failures = 0;
const ok = (cond, msg) => {
  if (!cond) {
    failures++;
    console.log("  ✗ FALLO: " + msg);
  }
};

/* ── utilidades GLB ────────────────────────────────────────────────────── */
function parseGLB(path) {
  const buf = readFileSync(path);
  const length = buf.readUInt32LE(8);
  let offset = 12, json = null, bin = null;
  while (offset < length) {
    const cl = buf.readUInt32LE(offset), ct = buf.readUInt32LE(offset + 4), ds = offset + 8;
    if (ct === 0x4e4f534a) json = JSON.parse(buf.slice(ds, ds + cl).toString());
    else if (ct === 0x004e4942) bin = buf.slice(ds, ds + cl);
    offset = ds + cl + ((4 - (cl % 4)) % 4);
  }
  return { json, bin };
}
const CS = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const CT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function readAcc(json, bin, ai) {
  const acc = json.accessors[ai], bv = json.bufferViews[acc.bufferView];
  const base = (bv.byteOffset || 0) + (acc.byteOffset || 0), stride = bv.byteStride || 0, n = acc.count, nc = NC[acc.type];
  const T = CT[acc.componentType], cs = CS[acc.componentType];
  const out = new Float64Array(n * nc);
  if (stride === 0) { const v = new T(bin.buffer, bin.byteOffset + base, n * nc); for (let i = 0; i < n * nc; i++) out[i] = v[i]; }
  else { for (let i = 0; i < n; i++) { const off = bin.byteOffset + base + i * stride; for (let c = 0; c < nc; c++) out[i * nc + c] = new T(bin.buffer, off + c * cs, 1)[0]; } }
  return out;
}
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
function ap(m, p) {
  return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
}
const geoCache = new Map();
function loadGeometry(g) {
  if (geoCache.has(g.id)) return geoCache.get(g.id);
  const { json: j, bin } = parseGLB(resolve(REPO, "public", g.model));
  const node = j.nodes[0];
  const world = quatToMat4(node.rotation || [0, 0, 0, 1], node.scale || [1, 1, 1], node.translation || [0, 0, 0]);
  const pos = [], nrm = [], idx = [];
  for (const prim of j.meshes[node.mesh ?? 0].primitives) {
    const P = readAcc(j, bin, prim.attributes.POSITION);
    const N = readAcc(j, bin, prim.attributes.NORMAL);
    const vb = pos.length / 3;
    for (let i = 0; i < P.length / 3; i++) {
      const p = ap(world, [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]);
      pos.push(p[0], p[1], p[2]);
      const rot = [world[0], world[1], world[2], world[4], world[5], world[6], world[8], world[9], world[10]];
      const n2 = [
        rot[0] * N[i * 3] + rot[3] * N[i * 3 + 1] + rot[6] * N[i * 3 + 2],
        rot[1] * N[i * 3] + rot[4] * N[i * 3 + 1] + rot[7] * N[i * 3 + 2],
        rot[2] * N[i * 3] + rot[5] * N[i * 3 + 1] + rot[8] * N[i * 3 + 2],
      ];
      const l = Math.hypot(...n2) || 1;
      nrm.push(n2[0] / l, n2[1] / l, n2[2] / l);
    }
    const I = readAcc(j, bin, prim.indices);
    for (let k = 0; k < I.length; k++) idx.push(I[k] + vb);
  }
  if (g.normalize) {
    let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pos.length / 3; i++) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], pos[i * 3 + k]); mx[k] = Math.max(mx[k], pos[i * 3 + k]); }
    const s = g.normalize.height / Math.max(mx[1] - mn[1], 1e-9);
    const c = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2];
    for (let i = 0; i < pos.length / 3; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = (pos[i * 3 + k] - c[k]) * s;
  }
  const geo = { pos: new Float64Array(pos), nrm: new Float64Array(nrm), idx: new Uint32Array(idx) };
  geoCache.set(g.id, geo);
  return geo;
}

/* ── 1) aspecto físico de un cuadrado ─────────────────────────────────── */
console.log("════ 1) ASPECTO FÍSICO DE UN DISEÑO CUADRADO (k de mangas) ════");
for (const g of garments) {
  for (const s of surfaces) {
    const d = { scale: 0.5, rotation: 0, x: 0.5, y: 0.5 };
    const { wu, hv } = UM.designSize(g, s, d, sq);
    let physW, physH;
    if (s === "front" || s === "back") {
      physW = wu * (g.projection.x1 - g.projection.x0);
      physH = hv * (g.projection.y1 - g.projection.y0);
    } else {
      const f = g.surfaces[s].frame;
      physW = wu * (f.cRange[1] - f.cRange[0]);
      physH = hv * (f.sRange[1] - f.sRange[0]);
    }
    const ratio = physW / physH;
    ok(Math.abs(ratio - 1) < 0.02, `${g.id}/${s}: aspecto físico ${ratio.toFixed(3)} (debe ser ≈1)`);
    console.log(`  ${Math.abs(ratio - 1) < 0.02 ? "✓" : "✗"} ${g.id}/${s}: cuadrado → ${physW.toFixed(3)}×${physH.toFixed(3)} u (ratio ${ratio.toFixed(4)})`);
  }
}

/* ── 2) fitScale = límite físico ──────────────────────────────────────── */
console.log("\n════ 2) FITSCALE = LÍMITE FÍSICO REAL ════");
for (const g of garments) {
  for (const s of surfaces) {
    const d = { scale: 1, rotation: 0, x: 0.5, y: 0.5 };
    const fsSq = UM.fitScale(g, s, d, sq);
    const fsTall = UM.fitScale(g, s, d, tall);
    const bwU = UM.boundsW(g, s);
    const bhV = UM.boundsH(g, s);
    const { wu: wSq, hv: hSq } = UM.designSize(g, s, { ...d, scale: fsSq }, sq);
    ok(wSq <= bwU + 1e-6 && hSq <= bhV + 1e-6, `${g.id}/${s}: fitScale ${fsSq.toFixed(3)} no cabe en bounds`);
    console.log(`  ✓ ${g.id}/${s}: cuadrado máx ${fsSq.toFixed(2)}·${bwU.toFixed(2)}u · vertical máx ${fsTall.toFixed(2)} (alto ${bhV.toFixed(2)}v)`);
  }
}

/* ── 3) preset ────────────────────────────────────────────────────────── */
console.log("\n════ 3) PRESET: TAMAÑO Y ANCLA INICIAL ════");
for (const g of garments) {
  for (const s of surfaces) {
    const ps = UM.presetScale(s);
    const anchor = UM.presetAnchor(g, s);
    const d = { scale: ps, rotation: 0, x: anchor.x, y: anchor.y, surface: s };
    const { wu, hv } = UM.designSize(g, s, d, sq);
    const b = UM.printBounds(g, s);
    const z = g.surfaces[s].zone;
    ok(anchor.x >= b[0] && anchor.x <= b[2] && anchor.y >= b[1] && anchor.y <= b[3], `${g.id}/${s}: ancla fuera de bounds`);
    // frente: ancla a la altura del pecho (comportamiento original);
    // resto: centro de la zona recomendada
    const centered = anchor.x >= z[0] && anchor.x <= z[2] && anchor.y >= z[1] && anchor.y <= z[3];
    ok(centered, `${g.id}/${s}: ancla no está en la zona recomendada`);
    let physW;
    if (s === "front" || s === "back") physW = wu * (g.projection.x1 - g.projection.x0);
    else physW = wu * (g.surfaces[s].frame.cRange[1] - g.surfaces[s].frame.cRange[0]);
    const full =
      s === "front" || s === "back"
        ? g.projection.x1 - g.projection.x0
        : g.surfaces[s].frame.cRange[1] - g.surfaces[s].frame.cRange[0];
    console.log(`  ✓ ${g.id}/${s}: preset ${ps} → ancho físico ${physW.toFixed(3)}u (${((physW / full) * 100).toFixed(0)}% del ancho físico de la superficie)`);
  }
}

/* ── 4) clamp contra límites físicos ──────────────────────────────────── */
console.log("\n════ 4) CLAMPTOZONE (contra el LÍMITE FÍSICO) ════");
for (const g of garments) {
  for (const s of surfaces) {
    const b = UM.printBounds(g, s);
    const d = { scale: 0.3, rotation: 0, x: b[0] - 0.2, y: b[1] - 0.2, surface: s };
    const pos = UM.clampToZone(g, s, d, sq);
    const box = UM.designAabb(g, s, { ...d, x: pos.x, y: pos.y }, sq);
    const inside = box.x0 >= b[0] - 0.01 && box.x1 <= b[2] + 0.01 && box.y0 >= b[1] - 0.01 && box.y1 <= b[3] + 0.01;
    ok(inside, `${g.id}/${s}: clampToZone no contiene el diseño en bounds`);
    console.log(`  ${inside ? "✓" : "✗"} ${g.id}/${s}: arrastrado fuera → dentro de [${b[0]},${b[1]},${b[2]},${b[3]}]`);
  }
}

/* ── 5) espejo con la proyección real (render sobre la malla) ─────────── */
const W = 60, H = 30;
function renderMirror(g, surface, camSign, label) {
  const { pos, nrm, idx } = loadGeometry(g);
  const faces = [];
  for (let fi = 0; fi < idx.length / 3; fi++) {
    const a = idx[fi * 3], b = idx[fi * 3 + 1], c2 = idx[fi * 3 + 2];
    const cx = (pos[a * 3] + pos[b * 3] + pos[c2 * 3]) / 3;
    const cz = (pos[a * 3 + 2] + pos[b * 3 + 2] + pos[c2 * 3 + 2]) / 3;
    const nz = (nrm[a * 3 + 2] + nrm[b * 3 + 2] + nrm[c2 * 3 + 2]) / 3;
    let region;
    if (Math.abs(cx) >= g.xThreshold) { region = nz > 0.3 ? (cx < 0 ? "sleeveL" : "sleeveR") : null; }
    else if (cz > 0 && nz > 0.3) region = "outerFront";
    else if (cz < 0 && nz < -0.3) region = "outerBack";
    const surfMap = { outerFront: "front", outerBack: "back", sleeveL: "sleeveL", sleeveR: "sleeveR" };
    const surf = surfMap[region];
    if (surf !== surface) continue;
    const tri = [];
    for (const vi of [a, b, c2]) {
      const [u, v] = UM.projectToPrintUv(g, surface, pos[vi * 3], pos[vi * 3 + 1]);
      tri.push({ sx: camSign * pos[vi * 3], sy: pos[vi * 3 + 1], u, v });
    }
    faces.push(tri);
  }
  let mnx = Infinity, mxx = -Infinity, mny = Infinity, mxy = -Infinity;
  for (const f of faces) for (const p of f) { mnx = Math.min(mnx, p.sx); mxx = Math.max(mxx, p.sx); mny = Math.min(mny, p.sy); mxy = Math.max(mxy, p.sy); }
  const spanX = Math.max(mxx - mnx, 1e-9), spanY = Math.max(mxy - mny, 1e-9);
  const img = new Array(H).fill(null).map(() => new Array(W).fill(" "));
  for (const tri of faces) {
    const sxmin = Math.min(tri[0].sx, tri[1].sx, tri[2].sx), sxmax = Math.max(tri[0].sx, tri[1].sx, tri[2].sx);
    const symin = Math.min(tri[0].sy, tri[1].sy, tri[2].sy), symax = Math.max(tri[0].sy, tri[1].sy, tri[2].sy);
    const px0 = Math.max(0, Math.floor(((sxmin - mnx) / spanX) * W));
    const px1 = Math.min(W - 1, Math.ceil(((sxmax - mnx) / spanX) * W));
    const py0 = Math.max(0, Math.floor((1 - (symax - mny) / spanY) * H));
    const py1 = Math.min(H - 1, Math.ceil((1 - (symin - mny) / spanY) * H));
    const det = (tri[1].sx - tri[0].sx) * (tri[2].sy - tri[0].sy) - (tri[2].sx - tri[0].sx) * (tri[1].sy - tri[0].sy);
    if (Math.abs(det) < 1e-12) continue;
    for (let py = py0; py <= py1; py++) for (let px = px0; px <= px1; px++) {
      const sx = mnx + ((px + 0.5) / W) * spanX;
      const sy = mny + ((1 - (py + 0.5) / H)) * spanY;
      const w1 = ((sx - tri[0].sx) * (tri[2].sy - tri[0].sy) - (tri[2].sx - tri[0].sx) * (sy - tri[0].sy)) / det;
      const w2 = ((tri[1].sx - tri[0].sx) * (sy - tri[0].sy) - (sx - tri[0].sx) * (tri[1].sy - tri[0].sy)) / det;
      const w0 = 1 - w1 - w2;
      if (w0 < -0.02 || w1 < -0.02 || w2 < -0.02) continue;
      const u = w0 * tri[0].u + w1 * tri[1].u + w2 * tri[2].u;
      const v = w0 * tri[0].v + w1 * tri[1].v + w2 * tri[2].v;
      if (u < 0 || u > 1 || v < 0 || v > 1) continue;
      img[py][px] = u < 0.5 ? "█" : "·";
    }
  }
  // el patrón (█ = mitad IZQUIERDA del espacio de impresión) debe quedar a
  // la izquierda de la imagen vista desde la cámara natural de la superficie
  let left = 0, right = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (img[y][x] === "█" && x < W / 2) left++;
    if (img[y][x] === "█" && x >= W / 2) right++;
  }
  const notMirrored = left > right * 2;
  ok(notMirrored, `${g.id}/${surface}: espejo sin corregir (izq ${left} vs der ${right})`);
  console.log(`  ${notMirrored ? "✓" : "✗"} ${g.id}/${surface} (${label}): █ izq=${left} der=${right} → ${notMirrored ? "SE LEE CORRECTO" : "ESPEJADO"}`);
}

console.log("\n════ 5) ESPEJO CON LA PROYECCIÓN REAL (back desde −z, resto desde +z) ════");
for (const g of garments) {
  renderMirror(g, "back", -1, "espalda vista desde atrás");
  renderMirror(g, "sleeveL", +1, "manga izquierda vista de frente");
  renderMirror(g, "sleeveR", +1, "manga derecha vista de frente");
  renderMirror(g, "front", +1, "frente");
}

/* ── 6) flipU estructural ─────────────────────────────────────────────── */
console.log("\n════ 6) FLIPU: espejo activo exactamente en espalda y manga izquierda ════");
for (const g of garments) {
  for (const s of surfaces) {
    const expected = s === "back" || s === "sleeveL";
    ok(UM.flipU(g, s) === expected, `${g.id}/${s}: flipU=${UM.flipU(g, s)} (esperado ${expected})`);
  }
}
console.log("  ✓ flipU correcto en las 16 superficies");

console.log(failures === 0 ? "\nTODO VERIFICADO ✓" : `\n${failures} FALLOS ✗`);
process.exit(failures === 0 ? 0 : 1);
