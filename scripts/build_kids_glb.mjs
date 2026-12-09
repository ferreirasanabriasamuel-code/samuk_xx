/**
 * FERREIRA CUSTOM STUDIO — PRENDA KIDS desde el FBX de alta calidad.
 *
 * Pipeline sobre Hi_T-shirt.fbx (165k verts / 55k tris):
 *
 * 1. CARGA FBX (FBXLoader de three, el mismo stack del visor).
 * 2. ADAPTACIÓN GEOMÉTRICA A PROPORCIONES INFANTILES — deformación por
 *    regiones verticales con falloff suave (cuerpo más corto y angosto,
 *    hombros levemente menores), NO una escala uniforme: conservar
 *    pliegues, costuras y volumen del original.
 * 3. ESCALA/centrado al contrato de unidades del estudio (~1.3 de alto).
 * 4. Re-cálculo de normales para el shading de la malla deformada.
 * 5. EXPORT GLB con las mismas señas que remera-clasica/oversize:
 *    1 malla · 1 material MeshStandardMaterial · mapas base/MR/normal
 *    JPEG · POSITION/NORMAL/TEXCOORD_0 · node "Mesh".
 *
 * Texturas de tela: scripts/kids-textures/ (generadas con PIL — el FBX
 * original trae Phong gris plano, mapas Ambient no soportados).
 */

import { readFileSync, writeFileSync } from "node:fs";
import { createCanvas, ImageData } from "canvas";

import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import * as THREE from "three";

/* ── entorno DOM mínimo para FBXLoader/GLTFExporter (Node) ─────── */
// clases canónicas: node-canvas implementa los mismos interfaces, y
// GLTFExporter valida con `instanceof` — se registran globales para que
// pasen (HTMLImageElement/HTMLCanvasElement no existen en Node).
class HTMLImageElement {}
class HTMLCanvasElement {}
globalThis.HTMLImageElement = HTMLImageElement;
globalThis.HTMLCanvasElement = HTMLCanvasElement;
globalThis.Image = HTMLImageElement;
// ImageData: la NATIVA de node-canvas (putImageData la exige por tipo)
globalThis.ImageData = ImageData;

/** envuelve un node-canvas para la interfaz DOM que GLTFExporter usa:
 *  instanceof HTMLCanvasElement + getContext + toBlob + width/height.
 *  Se marca con __native para que drawImage de OTRO contexto proxy pueda
 *  pintarlo directamente (canvas nativo subyacente). */
function wrapCanvas(c) {
  const w = Object.create(HTMLCanvasElement.prototype);
  w.__native = c;
  Object.defineProperty(w, "width", { get: () => c.width, set: (v) => { c.width = v; } });
  Object.defineProperty(w, "height", { get: () => c.height, set: (v) => { c.height = v; } });
  w.getContext = (type, opts) => {
    const ctx = c.getContext(type, opts);
    if (!ctx) return ctx;
    const origDraw = ctx.drawImage.bind(ctx);
    const origPut = ctx.putImageData.bind(ctx);
    return new Proxy(ctx, {
      get(target, prop) {
        if (prop === "drawImage") {
          return (img, ...rest) => {
            // DataTexture ({data,width,height} o su .image): putImageData
            const data = img?.data ?? img?.image?.data;
            const wpx = img?.width ?? img?.image?.width;
            const hpx = img?.height ?? img?.image?.height;
            if (data && wpx && hpx) {
              origPut(new ImageData(new Uint8ClampedArray(data), wpx, hpx), 0, 0);
              return;
            }
            // otro wrapCanvas: se pinta su canvas nativo subyacente
            if (img?.__native) return origDraw(img.__native, ...rest);
            return origDraw(img, ...rest);
          };
        }
        const val = Reflect.get(target, prop);
        return typeof val === "function" ? val.bind(target) : val;
      },
    });
  };
  w.toBlob = (cb, mime, q) => {
    c.toBuffer((err, buf) => {
      if (err) throw err;
      cb({
        arrayBuffer: () => Promise.resolve(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)),
        size: buf.length,
        type: mime,
      });
    }, mime === "image/jpeg" ? "image/jpeg" : "image/png", q ?? 0.92);
  };
  w.toDataURL = () => c.toDataURLSync("image/png");
  return w;
}

globalThis.document = {
  createElementNS: (_ns, tag) => {
    if (tag === "img") {
      const el = Object.create(HTMLImageElement.prototype);
      el.addEventListener = () => {};
      el.removeEventListener = () => {};
      return el;
    }
    if (tag === "canvas") return wrapCanvas(createCanvas(1, 1));
    return {};
  },
  createElement: (t) => globalThis.document.createElementNS("http://www.w3.org/1999/xhtml", t),
};
globalThis.window = { URL: { createObjectURL: () => "blob:stub", revokeObjectURL() {} } };
globalThis.self = globalThis;

// FileReader: el exporter lee el blob de toBlob para incrustarlo en el GLB
class FileReader {
  constructor() { this.result = null; this.onload = null; this.onloadend = null; }
  #fire() {
    this.onload?.({ target: this });
    this.onloadend?.({ target: this });
  }
  readAsArrayBuffer(blob) {
    queueMicrotask(async () => {
      this.result = await blob.arrayBuffer();
      this.#fire();
    });
  }
  readAsDataURL(blob) {
    queueMicrotask(async () => {
      this.result = `data:${blob.type};base64,${Buffer.from(await blob.arrayBuffer()).toString("base64")}`;
      this.#fire();
    });
  }
}
globalThis.FileReader = FileReader;
globalThis.Blob = class Blob {
  constructor(parts = [], opts = {}) {
    this.type = opts.type ?? "application/octet-stream";
    // DataView/ArrayBuffer/TypedArray/buffer: Buffer.from() no copia
    // DataView (produce 0 bytes) — se convierten por su buffer subyacente
    this.__buf = Buffer.concat(parts.map((p) => {
      if (Buffer.isBuffer(p)) return p;
      if (ArrayBuffer.isView(p) && !(p instanceof DataView)) {
        const b = Buffer.from(p.buffer, p.byteOffset, p.byteLength);
        return b;
      }
      const ab = ArrayBuffer.isView(p) ? p.buffer : p; // DataView o ArrayBuffer
      return Buffer.from(ab instanceof ArrayBuffer ? ab : Buffer.from(String(ab)));
    }));
  }
  arrayBuffer() {
    const b = this.__buf;
    return Promise.resolve(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  }
  get size() { return this.__buf.length; }
};

/* ── 1) carga del FBX original ─────────────────────────────────── */
const nodeBuf = readFileSync("scripts/Hi_T-shirt-original.fbx");
const fbxBuffer = nodeBuf.buffer.slice(nodeBuf.byteOffset, nodeBuf.byteOffset + nodeBuf.byteLength);
const group = new FBXLoader().parse(fbxBuffer);

let mesh = null;
group.traverse((o) => { if (!mesh && o.isMesh) mesh = o; });
if (!mesh) throw new Error("El FBX no contiene malla");

mesh.updateMatrixWorld(true);
const geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
geo.computeBoundingBox();
const bb = geo.boundingBox;
const heightOrig = bb.max.y - bb.min.y;
console.log("FBX: altura original:", heightOrig.toFixed(1), "unidades");

/* ── 2) adaptación a proporciones INFANTILES ───────────────────── */
const pos = geo.getAttribute("position");
const v = new THREE.Vector3();

// líneas verticales de referencia (fracciones de la altura original)
const neckLine = bb.max.y - heightOrig * 0.18;
const shoulderLine = bb.max.y - heightOrig * 0.26;

// parámetros de silueta kids (moderación: no exagerar)
const SHORTEN = 0.14;   // cuerpo 14% más corto
const NARROW = 0.20;    // torso 20% más angosto
const SHOULDER = 0.08;  // hombros 8% menores

for (let i = 0; i < pos.count; i++) {
  v.fromBufferAttribute(pos, i);
  const t = THREE.MathUtils.clamp((v.y - bb.min.y) / (neckLine - bb.min.y), 0, 1);
  const ts = THREE.MathUtils.clamp((v.y - bb.min.y) / (shoulderLine - bb.min.y), 0, 1);
  let widthK;
  if (ts > 0.95) {
    // ribete del cuello: casi intacto
    widthK = 0.99;
  } else if (ts > 0.8) {
    // hombros: reducción suave hacia el cuello
    widthK = 1 - SHOULDER * ((ts - 0.8) / 0.2);
  } else {
    // torso: angostado con leve apertura hacia el dobladillo
    widthK = 1 - NARROW * (0.85 + 0.15 * (1 - t));
  }
  v.x *= widthK;
  v.z *= 1 - 0.10 * (1 - ts); // profundidad levemente menor abajo
  // acortado del cuerpo (bajo el cuello)
  if (v.y < neckLine) {
    const rel = (v.y - bb.min.y) / (neckLine - bb.min.y);
    v.y = bb.min.y + rel * (1 - SHORTEN) * (neckLine - bb.min.y);
  }
  pos.setXYZ(i, v.x, v.y, v.z);
}
geo.attributes.position.needsUpdate = true;
geo.computeBoundingBox();
geo.computeBoundingSphere();

/* ── 3) escala y centrado al contrato del estudio ──────────────── */
const bb2 = geo.boundingBox;
const targetH = 1.32; // prenda infantil frente a 1.9 de la adulta
const s = targetH / (bb2.max.y - bb2.min.y);
geo.translate(-(bb2.min.x + bb2.max.x) / 2, -bb2.min.y, -(bb2.min.z + bb2.max.z) / 2);
geo.scale(s, s, s);
// el FBX ya viene con FRENTE=±z y MANGAS=±x (verificado sobre los datos
// crudos: mangas en |x| alto solo entre y 1200-1500 del original) — misma
// orientación que los otros GLB. No se rota.
geo.computeBoundingBox();
geo.computeVertexNormals();
const bbF = geo.boundingBox;
console.log("Kids bbox final:",
  bbF.min.toArray().map((n) => n.toFixed(3)).join(","),
  "→", bbF.max.toArray().map((n) => n.toFixed(3)).join(","));
console.log("verts:", geo.getAttribute("position").count,
  "| tris:", (geo.getIndex() ? geo.getIndex().count : pos.count) / 3);

/* ── 4) texturas desde archivos generados con PIL ───────────────── */
import { loadImage as ncLoadImage } from "canvas";

/** En Node (sin DOM) la vía fiable de GLTFExporter es la rama DataTexture
 *  (putImageData): se cargan los JPEG y se convierten a DataTexture RGBA. */
async function fileTexture(path, colorSpace) {
  const img = await ncLoadImage(path);
  const c = createCanvas(img.width, img.height);
  c.getContext("2d").drawImage(img, 0, 0);
  const data = c.getContext("2d").getImageData(0, 0, img.width, img.height).data;
  const tex = new THREE.DataTexture(
    new Uint8Array(data.buffer.slice(0)), // copia propia
    img.width,
    img.height,
    THREE.RGBAFormat,
    THREE.UnsignedByteType,
  );
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = colorSpace;
  tex.flipY = true; // DataTexture no se volteó: el exporter espera v arriba
  tex.needsUpdate = true;
  return tex;
}
const mapTex = await fileTexture("scripts/kids-textures/kids-fabric.jpg", THREE.SRGBColorSpace);
const normTex = await fileTexture("scripts/kids-textures/kids-normal.jpg", THREE.NoColorSpace);
const mrTex = await fileTexture("scripts/kids-textures/kids-mr.jpg", THREE.NoColorSpace);

/* ── 5) material y export GLB ──────────────────────────────────── */
const mat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  roughness: 0.9,
  metalness: 0.0,
  map: mapTex,
  normalMap: normTex,
  metalnessMap: mrTex,
  roughnessMap: mrTex,
  side: THREE.FrontSide,
});
mat.normalScale = new THREE.Vector2(0.35, 0.35);

const kidsMesh = new THREE.Mesh(geo, mat);
kidsMesh.name = "Mesh";
const root = new THREE.Group();
root.name = "Scene";
root.add(kidsMesh);

const exporter = new GLTFExporter();
await new Promise((resolve, reject) => {
  exporter.parse(
    root,
    (result) => {
      if (result instanceof ArrayBuffer) {
        writeFileSync("public/models/remera-kids.glb", Buffer.from(result));
        const kb = (Buffer.byteLength(result) / 1024).toFixed(0);
        console.log(`GLB Kids escrito: public/models/remera-kids.glb (${kb} KB)`);
      } else reject(new Error("export devuelto JSON, se esperaba binario"));
      resolve();
    },
    (err) => reject(err),
    { binary: true },
  );
});
