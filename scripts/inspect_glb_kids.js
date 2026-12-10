#!/usr/bin/env node
/**
 * inspect_glb_kids.js — Fase A: inspección profunda de los GLB de Kids.
 * Parsea el formato GLB (header + chunk JSON + chunk BIN) sin dependencias,
 * y volca: escenas, nodos, transformaciones, mallas (triángulos, vértices,
 * posiciones/UV reales decodificados), materiales, texturas, dimensiones
 * mundiales (con transformaciones aplicadas) y rangos UV.
 *
 * Uso: node inspect_glb_kids.js <archivo.glb> [...más.glb]
 */
import { readFileSync } from 'node:fs';

const TARGETS = process.argv.slice(2);
if (TARGETS.length === 0) {
  console.error('Uso: node inspect_glb_kids.js <a.glb> [b.glb ...]');
  process.exit(1);
}

// ---------- Parseo GLB ----------
function parseGLB(path) {
  const buf = readFileSync(path);
  if (buf.length < 12) throw new Error('Archivo demasiado corto');
  const magic = buf.readUInt32LE(0);
  const version = buf.readUInt32LE(4);
  const length = buf.readUInt32LE(8);
  if (magic !== 0x46546c67) throw new Error('No es un GLB (magic ' + magic.toString(16) + ')');
  let offset = 12;
  let json = null;
  let bin = null;
  while (offset < length) {
    const chunkLength = buf.readUInt32LE(offset);
    const chunkType = buf.readUInt32LE(offset + 4);
    const dataStart = offset + 8;
    if (chunkType === 0x4e4f534a) {
      json = JSON.parse(buf.slice(dataStart, dataStart + chunkLength).toString('utf8'));
    } else if (chunkType === 0x004e4942) {
      bin = buf.slice(dataStart, dataStart + chunkLength);
    }
    offset = dataStart + chunkLength + ((4 - (chunkLength % 4)) % 4);
  }
  return { json, bin, byteLength: buf.length };
}

// ---------- Decodificación de accessors ----------
const COMP_SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
function componentType(bt) {
  switch (bt) {
    case 5120: return Int8Array;
    case 5121: return Uint8Array;
    case 5122: return Int16Array;
    case 5123: return Uint16Array;
    case 5125: return Uint32Array;
    case 5126: return Float32Array;
    default: throw new Error('componentType desconocido: ' + bt);
  }
}
const NUM_COMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function readAccessor(gltf, bin, ai) {
  const acc = gltf.accessors[ai];
  const bv = gltf.bufferViews[acc.bufferView];
  const base = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const stride = bv.byteStride || 0;
  const n = acc.count;
  const nc = NUM_COMP[acc.type];
  const T = componentType(acc.componentType);
  const out = new Float64Array(n * nc);
  if (stride === 0) {
    const view = new T(bin.buffer, bin.byteOffset + base, n * nc);
    for (let i = 0; i < n * nc; i++) out[i] = view[i];
  } else {
    for (let i = 0; i < n; i++) {
      const off = bin.byteOffset + base + i * stride;
      for (let c = 0; c < nc; c++) {
        out[i * nc + c] = bin[off + c * COMP_SIZE[acc.componentType]] === undefined
          ? 0
          : new T(bin.buffer, off + c * COMP_SIZE[acc.componentType], 1)[0];
      }
    }
  }
  return { data: out, count: n, nc, min: acc.min, max: acc.max };
}

// ---------- Matemáticas mínimas ----------
function quatToMat4(q, s, t) {
  const [x, y, z, w] = q;
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2;
  const wx = w * x2, wy = w * y2, wz = w * z2;
  const [sx, sy, sz] = s;
  return [
    (1 - (yy + zz)) * sx, (xy + wz) * sx, (xz - wy) * sx, 0,
    (xy - wz) * sy, (1 - (xx + zz)) * sy, (yz + wx) * sy, 0,
    (xz + wy) * sz, (yz - wx) * sz, (1 - (xx + yy)) * sz, 0,
    t[0], t[1], t[2], 1,
  ];
}
function mat4Mul(a, b) { // a * b (column-major)
  const out = new Array(16).fill(0);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let v = 0;
      for (let k = 0; k < 4; k++) v += a[k * 4 + r] * b[c * 4 + k];
      out[c * 4 + r] = v;
    }
  return out;
}
const IDENT = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function nodeMatrix(node) {
  if (node.matrix) return node.matrix.slice();
  return quatToMat4(
    node.rotation || [0, 0, 0, 1],
    node.scale || [1, 1, 1],
    node.translation || [0, 0, 0],
  );
}

// ---------- Inspección ----------
function inspect(path) {
  const { json: g, bin, byteLength } = parseGLB(path);
  console.log('\n' + '='.repeat(76));
  console.log('ARCHIVO: ' + path + '  (' + byteLength + ' bytes)');
  console.log('='.repeat(76));
  console.log('glTF version:', g.asset && g.asset.version, '| generator:', g.asset && g.asset.generator);
  console.log('Escenas:', (g.scenes || []).length, '| Nodos:', (g.nodes || []).length, '| Mallas:', (g.meshes || []).length, '| Materiales:', (g.materials || []).length, '| Imágenes:', (g.images || []).length, '| Texturas:', (g.textures || []).length);

  // materiales
  console.log('\n--- MATERIALES ---');
  (g.materials || []).forEach((m, i) => {
    const pbr = m.pbrMetallicRoughness || {};
    console.log(`  [${i}] "${m.name}" doubleSided=${m.doubleSided} baseColorFactor=${JSON.stringify(pbr.baseColorFactor)} metalness=${pbr.metallicFactor} roughness=${pbr.roughnessFactor}`);
  });

  // imágenes
  console.log('\n--- IMÁGENES ---');
  (g.images || []).forEach((img, i) => {
    console.log(`  [${i}] "${img.name || ''}" mimeType=${img.mimeType || '?'} uri=${img.uri || '(embebida, bufferView ' + img.bufferView + ')'}`);
  });

  // Jerarquía de escena con transformaciones
  console.log('\n--- JERARQUÍA DE ESCENA (transformaciones locales) ---');
  const scene = g.scenes[g.scene || 0];
  const worldMat = {};
  function walk(nodeIdx, parent, depth) {
    const node = g.nodes[nodeIdx];
    const local = nodeMatrix(node);
    const world = parent === null ? local : mat4Mul(local, worldMat[parent]);
    worldMat[nodeIdx] = world;
    const pad = '  '.repeat(depth + 1);
    const meshInfo = node.mesh !== undefined ? ` mesh=${node.mesh}` : '';
    const t = node.translation ? ` t=[${node.translation.map(v => +v.toFixed(4)).join(', ')}]` : '';
    const r = node.rotation ? ` r=[${node.rotation.map(v => +v.toFixed(4)).join(', ')}]` : '';
    const s = node.scale ? ` s=[${node.scale.map(v => +v.toFixed(4)).join(', ')}]` : '';
    const mx = node.matrix ? ` matrix=SÍ` : '';
    console.log(`${pad}nodo[${nodeIdx}] "${node.name || ''}"${meshInfo}${t}${r}${s}${mx}`);
    (node.children || []).forEach(c => walk(c, nodeIdx, depth + 1));
  }
  (scene.nodes || []).forEach(n => walk(n, null, 0));

  // meshes
  console.log('\n--- MALLAS ---');
  let totalTris = 0, totalVerts = 0, totalUnique = 0;
  const allBounds = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  (g.meshes || []).forEach((mesh, mi) => {
    console.log(`\n  MALLA[${mi}] "${mesh.name}" primitivas=${mesh.primitives.length}`);
    mesh.primitives.forEach((prim, pi) => {
      const posAcc = g.accessors[prim.attributes.POSITION];
      const idxInfo = prim.indices !== undefined ? readAccessor(g, bin, prim.indices) : null;
      const verts = posAcc.count;
      const tris = idxInfo ? idxInfo.count / 3 : verts / 3;
      totalTris += tris; totalVerts += verts; totalUnique += verts;
      const mat = prim.material !== undefined ? `"${(g.materials[prim.material] || {}).name}"` : '(sin material)';
      const uvAttr = prim.attributes.TEXCOORD_0 !== undefined ? g.accessors[prim.attributes.TEXCOORD_0] : null;
      const normAttr = prim.attributes.NORMAL !== undefined ? g.accessors[prim.attributes.NORMAL] : null;
      console.log(`    primitiva[${pi}] modo=${prim.mode ?? 4} material=${mat} vértices=${verts} índices=${idxInfo ? idxInfo.count : '—'} triángulos=${tris}`);
      console.log(`      POS min=[${posAcc.min.map(v => +v.toFixed(3)).join(', ')}] max=[${posAcc.max.map(v => +v.toFixed(3)).join(', ')}]`);
      if (normAttr) console.log(`      NORMALES: presente${normAttr.min ? ' min=[' + normAttr.min.map(v => +v.toFixed(3)).join(',') + ']' : ''}`);
      if (uvAttr) console.log(`      UV0 min=[${(uvAttr.min || []).map(v => +v.toFixed(3)).join(', ')}] max=[${(uvAttr.max || []).map(v => +v.toFixed(3)).join(', ')}]`);
      else console.log(`      UV0: AUSENTE`);
      // decodificar posiciones y transformar al mundo para dimensiones reales
      const world = findWorldForMesh(g, worldMat, mi);
      const pos = readAccessor(g, bin, prim.attributes.POSITION);
      const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
      let uvOut = 0;
      const uv = uvAttr ? readAccessor(g, bin, prim.attributes.TEXCOORD_0) : null;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.data[i * 3], y = pos.data[i * 3 + 1], z = pos.data[i * 3 + 2];
        if (world) {
          const wx = world[0] * x + world[4] * y + world[8] * z + world[12];
          const wy = world[1] * x + world[5] * y + world[9] * z + world[13];
          const wz = world[2] * x + world[6] * y + world[10] * z + world[14];
          x = wx; y = wy; z = wz;
        }
        if (x < mn[0]) mn[0] = x; if (x > mx[0]) mx[0] = x;
        if (y < mn[1]) mn[1] = y; if (y > mx[1]) mx[1] = y;
        if (z < mn[2]) mn[2] = z; if (z > mx[2]) mx[2] = z;
        if (uv && (uv.data[i * 2] < 0 || uv.data[i * 2] > 1 || uv.data[i * 2 + 1] < 0 || uv.data[i * 2 + 1] > 1)) uvOut++;
      }
      for (let k = 0; k < 3; k++) {
        if (mn[k] < allBounds.min[k]) allBounds.min[k] = mn[k];
        if (mx[k] > allBounds.max[k]) allBounds.max[k] = mx[k];
      }
      console.log(`      MUNDO min=[${mn.map(v => +v.toFixed(4)).join(', ')}] max=[${mx.map(v => +v.toFixed(4)).join(', ')}] tamaño=${(mx[0] - mn[0]).toFixed(3)}×${(mx[1] - mn[1]).toFixed(3)}×${(mx[2] - mn[2]).toFixed(3)}`);
      if (uv) console.log(`      UV fuera de 0–1: ${uvOut} de ${uv.count} vértices con UV`);
    });
  });

  console.log(`\n--- RESUMEN ---`);
  console.log(`  Mallas: ${g.meshes.length} | Triángulos totales: ${totalTris} | Vértices (acumulados por primitiva): ${totalVerts}`);
  console.log(`  Bounds mundiales de TODA la geometría: min=[${allBounds.min.map(v => +v.toFixed(4)).join(', ')}] max=[${allBounds.max.map(v => +v.toFixed(4)).join(', ')}]`);
  const size = [allBounds.max[0] - allBounds.min[0], allBounds.max[1] - allBounds.min[1], allBounds.max[2] - allBounds.min[2]];
  console.log(`  Tamaño X×Y×Z: ${size[0].toFixed(3)} × ${size[1].toFixed(3)} × ${size[2].toFixed(3)}`);
  console.log(`  Centro: ${(size[0] / 2 + allBounds.min[0]).toFixed(3)}, ${(size[1] / 2 + allBounds.min[1]).toFixed(3)}, ${(size[2] / 2 + allBounds.min[2]).toFixed(3)}`);
  return { g, bin, totalTris, size };
}

function findWorldForMesh(g, worldMat, meshIdx) {
  for (const [ni, w] of Object.entries(worldMat)) {
    if (g.nodes[ni].mesh === meshIdx) return w;
  }
  return null;
}

TARGETS.forEach(inspect);
