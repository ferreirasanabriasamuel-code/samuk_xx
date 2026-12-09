/**
 * Inspección del FBX original Hi_T-shirt.fbx
 * Carga con FBXLoader de three (el mismo stack del visor) y reporta:
 * jerarquía, geometría (vértices/tris), bbox, materiales, UV.
 */
import { readFileSync } from "node:fs";

import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import * as THREE from "three";

// entorno Node: FBXLoader crea <img>/<canvas> para las texturas — se
// registran los nodos embebidos sin pasar por el DOM
const embedded = new Map(); // filename -> {data, ext}
globalThis.document = {
  createElementNS: (_ns, tag) => {
    if (tag === "img") {
      const el = {
        width: 0, height: 0,
        set src(v) {
          const hit = embedded.get(String(v).split(/[\\/]/).pop());
          if (hit) {
            el.width = hit.width; el.height = hit.height; el._data = hit;
          }
        },
        addEventListener() {}, removeEventListener() {},
        // dataURL embebido
        get src() { return el._src ?? ""; },
      };
      return el;
    }
    if (tag === "canvas") {
      return {
        width: 0, height: 0,
        getContext: () => ({ fillRect() {}, drawImage() {} }),
        toDataURL: () => "data:image/png;base64,",
        addEventListener() {},
      };
    }
    return {};
  },
  createElement: (t) => globalThis.document.createElementNS("http://www.w3.org/1999/xhtml", t),
};
globalThis.window = { URL: { createObjectURL: () => "blob:stub", revokeObjectURL() {} } };
globalThis.self = globalThis;

// fetch global no existe en Node: shim sobre readFileSync
globalThis.fetch = (url) => {
  const data = readFileSync(new URL(url, import.meta.url));
  return Promise.resolve({ arrayBuffer: () => data });
};

const loader = new FBXLoader();
// parse espera un ArrayBuffer plano (no un Buffer de Node, que es una vista)
const nodeBuf = readFileSync("scripts/Hi_T-shirt-original.fbx");
const fbxBuffer = nodeBuf.buffer.slice(
  nodeBuf.byteOffset,
  nodeBuf.byteOffset + nodeBuf.byteLength,
);
const group = loader.parse(fbxBuffer);

let totalVerts = 0;
let totalTris = 0;
const meshes = [];
group.updateMatrixWorld(true);
group.traverse((o) => {
  if (!o.isMesh) return;
  const g = o.geometry;
  const pos = g.getAttribute("position");
  const uv = g.getAttribute("uv");
  const idx = g.getIndex();
  const tris = idx ? idx.count / 3 : pos.count / 3;
  totalVerts += pos.count;
  totalTris += tris;
  const bbox = new THREE.Box3().setFromObject(o);
  const mats = Array.isArray(o.material) ? o.material : [o.material];
  // rango de UV presente
  let uvInfo = "sin UV";
  if (uv) {
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
    for (let i = 0; i < uv.count; i++) {
      minU = Math.min(minU, uv.getX(i)); maxU = Math.max(maxU, uv.getX(i));
      minV = Math.min(minV, uv.getY(i)); maxV = Math.max(maxV, uv.getY(i));
    }
    uvInfo = `u:[${minU.toFixed(3)},${maxU.toFixed(3)}] v:[${minV.toFixed(3)},${maxV.toFixed(3)}]`;
  }
  meshes.push({
    name: o.name,
    verts: pos.count,
    tris,
    uvInfo,
    bbox: bbox.isEmpty() ? "vacío" : {
      min: [bbox.min.x, bbox.min.y, bbox.min.z].map((n) => n.toFixed(2)),
      max: [bbox.max.x, bbox.max.y, bbox.max.z].map((n) => n.toFixed(2)),
    },
    materials: mats.map((m) => ({
      name: m.name,
      type: m.type,
      color: m.color ? `#${m.color.getHexString()}` : null,
      map: m.map ? `map:${m.map.name || "(sin nombre)"} ${m.map.image ? `${m.map.image.width}x${m.map.image.height}` : "?"}` : null,
      metalness: m.metalness ?? (m.isMeshPhongMaterial ? "phong(0)" : undefined),
      roughness: m.roughness ?? undefined,
    })),
  });
});

const root = new THREE.Box3().setFromObject(group);
console.log("=== INSPECCIÓN Hi_T-shirt.fbx ===");
console.log("meshes:", meshes.length, "| verts:", totalVerts, "| tris:", totalTris);
console.log("bbox raíz:", {
  min: [root.min.x, root.min.y, root.min.z].map((n) => n.toFixed(2)),
  max: [root.max.x, root.max.y, root.max.z].map((n) => n.toFixed(2)),
});
console.log("rotación raíz:", group.rotation, "| escala raíz:", group.scale);
console.log("hijos raíz:", group.children.map((c) => `${c.type}:${c.name}`).slice(0, 8));
for (const m of meshes) {
  console.log("---", m.name);
  console.log("   verts:", m.verts, "| tris:", m.tris, "| UV:", m.uvInfo);
  console.log("   bbox:", JSON.stringify(m.bbox));
  for (const mat of m.materials) console.log("   mat:", JSON.stringify(mat));
}
