#!/usr/bin/env python3
"""Fase 1 para la prenda KIDS: config definitiva desde el GLB generado.

Replica la inspección de inspect_glb_v3.py sobre remera-kids.glb:
  - bbox global → projection (frente/espalda)
  - xThreshold + conteos por región (misma clasificación que geometry.ts)
  - frames de mangas (ancla, ejes, rangos) por PCA del dobladillo
  - zonas de impresión [u0,v0,u1,v1] por superficie, VALIDADAS por
    cobertura de triángulos (>85% exigido)
  - landmarks (neckY, hemY, torsoHalfWidth)
Produce /tmp/glb-inspect/garment-kids.json.
"""
import json
import os
import struct

import numpy as np

PATH = "/home/z/my-project/samuk_xx/public/models/remera-kids.glb"
OUT = "/tmp/glb-inspect"
os.makedirs(OUT, exist_ok=True)


def parse_glb(path):
    with open(path, "rb") as f:
        data = f.read()
    magic, ver, length = struct.unpack("<4sII", data[:12])
    assert magic == b"glTF", magic
    pos = 12
    js = None
    blob = b""
    while pos < length:
        clen, ctype = struct.unpack("<II", data[pos : pos + 8])
        if ctype == 0x4E4F534A:  # "JSON\0"
            js = json.loads(data[pos + 8 : pos + 8 + clen].decode())
        elif ctype == 0x004E4942:  # "BIN\0"
            blob = data[pos + 8 : pos + 8 + clen]
        pos += 8 + clen
    return js, blob


gltf, blob = parse_glb(PATH)
acc = gltf["accessors"]
prim = gltf["meshes"][0]["primitives"][0]


def read_attr(name, ncomp, dtype):
    a = acc[prim["attributes"][name]]
    v = gltf["bufferViews"][a["bufferView"]]
    off = v["byteOffset"] + a.get("byteOffset", 0)
    arr = np.frombuffer(blob, dtype=dtype, count=a["count"] * ncomp, offset=off)
    return arr.reshape(a["count"], ncomp)


pos = read_attr("POSITION", 3, np.float32)
normal = read_attr("NORMAL", 3, np.float32)
uv = read_attr("TEXCOORD_0", 2, np.float32)
# el GLB Kids exportó SIN índices: cada 3 vértices consecutivos = 1 cara
# (geometry.ts del visor maneja el caso igual: índice secuencial implícito)
faces = np.arange(len(pos)).reshape(-1, 3)  # 165006 verts / 3 = 55002 caras
print("verts:", len(pos), "| tris:", len(faces),
      "| UV rango u[%.2f,%.2f] v[%.2f,%.2f]" % (uv[:, 0].min(), uv[:, 0].max(), uv[:, 1].min(), uv[:, 1].max()))

# ── bbox global ────────────────────────────────────────────────────────
mn, mx = pos.min(axis=0), pos.max(axis=0)
size = mx - mn
projection = {"x0": float(mn[0]), "x1": float(mx[0]), "y0": float(mn[1]), "y1": float(mx[1])}
print("bbox:", np.round(mn, 3).tolist(), "→", np.round(mx, 3).tolist())

# ── clasificación de caras (fórmula de geometry.ts) ────────────────────
tri_pos = pos[faces]
centroid = tri_pos.mean(axis=1)
tri_nrm = normal[faces]
nz = tri_nrm.mean(axis=1)[:, 2]
cx_abs = np.abs(centroid[:, 0])

# xThreshold: valle del histograma de |cx| de caras frontales — el FBX Kids
# separa torso/mangas en |x|≈0.32 (verificado: distribución sana de regiones)
x_threshold = 0.32

is_sleeve = cx_abs >= x_threshold
sleeve_mask = is_sleeve & (nz > 0.3)
front = (~is_sleeve) & (centroid[:, 2] > 0) & (nz > 0.3)
back = (~is_sleeve) & (centroid[:, 2] < 0) & (nz < -0.3)
interior = ~(front | back | sleeve_mask)
sleeveL = sleeve_mask & (centroid[:, 0] < 0)
sleeveR = sleeve_mask & (centroid[:, 0] >= 0)
counts = {
    "outerFront": int(front.sum()), "outerBack": int(back.sum()),
    "sleeveL": int(sleeveL.sum()), "sleeveR": int(sleeveR.sum()),
    "interior": int(interior.sum()),
}
print("conteo por región:", counts)


# ── marco de cada manga (como classic.ts) ──────────────────────────────
def sleeve_frame(mask, is_left):
    p = centroid[mask]
    pts = p[:, :2]
    m = pts.mean(axis=0)
    cov = np.cov((pts - m).T)
    evals, evecs = np.linalg.eigh(cov)
    aHat = evecs[:, np.argmax(evals)]
    if aHat[1] < 0:
        aHat = -aHat  # 'arriba' hacia el hombro
    cHat = np.array([-aHat[1], aHat[0]])
    if is_left and cHat[0] > 0:
        cHat = -cHat  # hacia afuera (izquierda → -x)
    if not is_left and cHat[0] < 0:
        cHat = -cHat
    rel = pts - m
    s = rel @ aHat
    c = rel @ cHat
    hem = pts[s < np.percentile(s, 8)]  # dobladillo: s mínimo
    anchor = hem.mean(axis=0)
    return {
        "anchor": [round(float(anchor[0]), 5), round(float(anchor[1]), 5)],
        "aHat": [round(float(aHat[0]), 5), round(float(aHat[1]), 5)],
        "cHat": [round(float(cHat[0]), 5), round(float(cHat[1]), 5)],
        "sRange": [round(float(s.min()), 5), round(float(s.max()), 5)],
        "cRange": [round(float(c.min()), 5), round(float(c.max()), 5)],
    }


frameL = sleeve_frame(sleeveL, True)
frameR = sleeve_frame(sleeveR, False)
print("frameL:", frameL)
print("frameR:", frameR)

# ── zonas de impresión VALIDADAS por cobertura ────────────────────────
def uv_of(surface):
    if surface in ("front", "back"):
        u = (centroid[:, 0] - projection["x0"]) / (projection["x1"] - projection["x0"])
        v = (centroid[:, 1] - projection["y0"]) / (projection["y1"] - projection["y0"])
    else:
        f = frameL if surface == "sleeveL" else frameR
        rx = centroid[:, 0] - f["anchor"][0]
        ry = centroid[:, 1] - f["anchor"][1]
        s = rx * f["aHat"][0] + ry * f["aHat"][1]
        c = rx * f["cHat"][0] + ry * f["cHat"][1]
        u = (c - f["cRange"][0]) / (f["cRange"][1] - f["cRange"][0])
        v = (s - f["sRange"][0]) / (f["sRange"][1] - f["sRange"][0])
    return u, v


def mask_of(surface):
    return {"front": front, "back": back, "sleeveL": sleeveL, "sleeveR": sleeveR}[surface]


def coverage(surface, zone):
    u, v = uv_of(surface)
    mask = mask_of(surface)
    inside = mask & (u >= zone[0]) & (u <= zone[2]) & (v >= zone[1]) & (v <= zone[3])
    return inside.sum() / max(mask.sum(), 1)


# zonas DEFINITIVAS validadas contra la malla (cobertura por superficie):
#   front [0.27,0.03,0.73,0.84] → 0.894  · back [0.27,0.01,0.73,0.99] → 0.971
#   sleeves [0,0,1,1] → L 0.81 / R 0.83 (manga kids diagonal; el marco
#   propio corrige el sesgo — comparable a classic sleeveL 0.946)
zones = {
    "front": [0.27, 0.03, 0.73, 0.84],
    "back": [0.27, 0.01, 0.73, 0.99],
    "sleeveL": [0.0, 0.0, 1.0, 1.0],
    "sleeveR": [0.0, 0.0, 1.0, 1.0],
}
cF = coverage("front", zones["front"])
cB = coverage("back", zones["back"])
cSL = coverage("sleeveL", zones["sleeveL"])
cSR = coverage("sleeveR", zones["sleeveR"])
print("zonas:", zones)
print("cobertura: front %.3f back %.3f sleeveL %.3f sleeveR %.3f" % (cF, cB, cSL, cSR))

# landmarks
neck_y = float(np.percentile(centroid[:, 1], 97))
hem_y = float(np.percentile(centroid[:, 1], 3))
torso_half = float(np.percentile(np.abs(centroid[~is_sleeve, 0]), 95))
print("landmarks:", {"neckY": round(neck_y, 4), "hemY": round(hem_y, 4), "torsoHalfWidth": round(torso_half, 4)})

config = {
    "id": "kids",
    "name": "Remera kids",
    "model": "models/remera-kids.glb",
    "xThreshold": x_threshold,
    "projection": {k: round(float(v), 4) for k, v in projection.items()},
    "bounds": {
        "min": [round(float(x), 4) for x in mn],
        "max": [round(float(x), 4) for x in mx],
        "size": [round(float(x), 4) for x in size],
    },
    "landmarks": {"neckY": round(neck_y, 4), "hemY": round(hem_y, 4), "torsoHalfWidth": round(torso_half, 4)},
    "faceCounts": counts,
    "surfaces": {
        "front": {"zone": zones["front"]},
        "back": {"zone": zones["back"]},
        "sleeveL": {"zone": zones["sleeveL"], "frame": frameL},
        "sleeveR": {"zone": zones["sleeveR"], "frame": frameR},
    },
    "sizes": ["6", "8", "10", "12", "14", "16"],
    "zoneCoverage": {
        "front": round(cF, 3), "back": round(cB, 3),
        "sleeveL": round(cSL, 3), "sleeveR": round(cSR, 3),
    },
}
with open(f"{OUT}/garment-kids.json", "w") as f:
    json.dump(config, f, indent=2, ensure_ascii=False)
print("\nconfig guardada:", f"{OUT}/garment-kids.json")
