#!/usr/bin/env python3
"""Validación visual independiente del pipeline Kids de TRES MALLAS.

Genera renders software (pintor por centroide) de:
  1. Sombreado Lambert blanco — frente/espalda/laterales (forma pura).
  2. Patrón de prueba de estampado — cuadrantes de color en el espacio de
     impresión de cada superficie (frente/espalda/mangas) + cruces blancas
     en u=0.5 y v=0.5, para verificar orientación y ubicación de los
     estampados tal como los proyecta el shader del visor.
  3. Sólo mangas coloreadas (verde izq / amarillo der) sobre blanco.

El patrón usa EXACTAMENTE projectPrintUv de geometry.ts:
  frente/espalda: u=(x-x0)/(x1-x0), v=(y-y0)/(y1-y0) sobre projection.
  mangas: frame anchor/aHat/cHat/sRange/cRange (relativos al ancla).
"""
import json
import os
import struct

import numpy as np
from PIL import Image, ImageDraw

# Raíz del repo (este script vive en <repo>/scripts/); la config de
# derive_kids_3mallas.py queda en /tmp.
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONFIG = json.load(open("/tmp/kids-3mallas/config-kids-3mallas.json"))
OUT = "/tmp/kids-3mallas"

# ── carga y pipeline (idéntico a derive_kids_3mallas.py) ───────────────
PATH = f"{ROOT}/public/models/remera-kids-prueba.glb"
with open(PATH, "rb") as f:
    data = f.read()
magic, ver, length = struct.unpack("<4sII", data[:12])
assert magic == b"glTF", magic
pos12 = 12
js, blob = None, b""
while pos12 < length:
    clen, ctype = struct.unpack("<II", data[pos12:pos12 + 8])
    if ctype == 0x4E4F534A:
        js = json.loads(data[pos12 + 8:pos12 + 8 + clen].decode())
    elif ctype == 0x004E4942:
        blob = data[pos12 + 8:pos12 + 8 + clen]
    pos12 += 8 + clen + ((4 - clen % 4) % 4)
acc = js["accessors"]


def read_acc(ai):
    a = acc[ai]
    v = js["bufferViews"][a["bufferView"]]
    off = v["byteOffset"] + a.get("byteOffset", 0)
    dt = {5120: "i1", 5121: "u1", 5122: "i2", 5123: "u2", 5125: "u4", 5126: "f4"}[a["componentType"]]
    nc = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[a["type"]]
    return np.frombuffer(blob, dtype=dt, count=a["count"] * nc, offset=off).reshape(a["count"], nc).astype(np.float64)


def quat_to_mat(q):
    x, y, z, w = q
    x2, y2, z2 = x + x, y + y, z + z
    xx, xy, xz = x * x2, x * y2, x * z2
    yy, yz, zz = y * y2, y * z2, z * z2
    wx, wy, wz = w * x2, w * y2, w * z2
    return np.array([
        [1 - (yy + zz), xy - wz, xz + wy],
        [xy + wz, 1 - (xx + zz), yz - wx],
        [xz - wy, yz + wx, 1 - (xx + yy)],
    ])


node = js["nodes"][0]
R = quat_to_mat(np.array(node.get("rotation", [0, 0, 0, 1])))
t_node = np.array(node.get("translation", [0, 0, 0]))
s_node = np.array(node.get("scale", [1, 1, 1]))
positions, normals, indices = [], [], []
voff = 0
for p in js["meshes"][0]["primitives"]:
    pos_p = read_acc(p["attributes"]["POSITION"])
    nrm_p = read_acc(p["attributes"]["NORMAL"])
    idx_p = read_acc(p["indices"]).astype(np.int64).reshape(-1, 3)
    positions.append(pos_p * s_node @ R.T + t_node)
    normals.append(nrm_p @ R.T)
    indices.append(idx_p + voff)
    voff += len(pos_p)
position = np.vstack(positions)
normal = np.vstack(normals)
normal /= np.linalg.norm(normal, axis=1, keepdims=True)
index = np.vstack(indices)

mn, mx = position.min(axis=0), position.max(axis=0)
center = (mn + mx) / 2
k = CONFIG["normalize"]["height"] / (mx[1] - mn[1])
position_n = (position - center) * k

tri_pos = position_n[index]
tri_nrm = normal[index]
centroid = tri_pos.mean(axis=1)
nz = tri_nrm[:, :, 2].mean(axis=1)
cx_abs = np.abs(centroid[:, 0])

thr = CONFIG["xThreshold"]
is_sleeve = cx_abs >= thr
sleeve_mask = is_sleeve & (nz > 0.3)
front = (~is_sleeve) & (centroid[:, 2] > 0) & (nz > 0.3)
back = (~is_sleeve) & (centroid[:, 2] < 0) & (nz < -0.3)
interior = ~(front | back | sleeve_mask)
sleeveL = sleeve_mask & (centroid[:, 0] < 0)
sleeveR = sleeve_mask & (centroid[:, 0] >= 0)

P = CONFIG["projection"]


def print_uv(surface, pts):
    """Réplica exacta de projectPrintUv (geometry.ts / uv-mapping.ts)."""
    if surface in ("front", "back"):
        u = (pts[:, 0] - P["x0"]) / (P["x1"] - P["x0"])
        v = (pts[:, 1] - P["y0"]) / (P["y1"] - P["y0"])
    else:
        f = CONFIG["surfaces"][surface]["frame"]
        rx = pts[:, 0] - f["anchor"][0]
        ry = pts[:, 1] - f["anchor"][1]
        s = rx * f["aHat"][0] + ry * f["aHat"][1]
        c = rx * f["cHat"][0] + ry * f["cHat"][1]
        u = (c - f["cRange"][0]) / (f["cRange"][1] - f["cRange"][0])
        v = (s - f["sRange"][0]) / (f["sRange"][1] - f["sRange"][0])
    return u, v


# ── patrón de prueba de estampado ──────────────────────────────────────
def pattern_color(u, v):
    """Cuadrantes + cruces: verifica orientación y continuidad.
    rojo=u<.5,v<.5 · verde=u>=.5,v<.5 · azul=u<.5,v>=.5 · amarillo=u>=.5,v>=.5
    franjas blancas en u≈0.5 y v≈0.5 y en los bordes 0/1."""
    col = np.zeros((len(u), 3), dtype=np.float64)
    r = (u < 0.5) & (v < 0.5)
    g = (u >= 0.5) & (v < 0.5)
    b = (u < 0.5) & (v >= 0.5)
    y = (u >= 0.5) & (v >= 0.5)
    col[r] = (200, 40, 40)
    col[g] = (40, 170, 60)
    col[b] = (40, 70, 200)
    col[y] = (210, 190, 40)
    cross = (np.abs(u - 0.5) < 0.03) | (np.abs(v - 0.5) < 0.03)
    cross |= (u < 0.02) | (u > 0.98) | (v < 0.02) | (v > 0.98)
    col[cross] = (255, 255, 255)
    return col


# color por cara según modo
def build_colors(mode):
    cols = np.tile(np.array([[0.86, 0.86, 0.85]]), (len(centroid), 1))
    if mode == "shaded":
        return None  # sombreado por normal
    if mode == "sleeves":
        cols[:] = (245, 245, 245)
        cols[sleeveL] = (30, 160, 60)
        cols[sleeveR] = (200, 160, 30)
        return cols
    if mode == "print":
        cols[:] = (235, 235, 233)
        for surface, mask in (("front", front), ("back", back),
                               ("sleeveL", sleeveL), ("sleeveR", sleeveR)):
            if not mask.any():
                continue
            u, v = print_uv(surface, centroid[mask])
            cols[mask] = pattern_color(u, v)
        # zonas de impresión de frente/espalda: borde de la zona en blanco
        for surface, mask in (("front", front), ("back", back)):
            u, v = print_uv(surface, centroid[mask])
            z = CONFIG["surfaces"][surface]["zone"]
            out = (u < z[0]) | (u > z[2]) | (v < z[1]) | (v > z[3])
            cols[mask] = np.where(out[:, None], (235, 235, 233), cols[mask])
        return cols
    raise ValueError(mode)


def render(view, mode, fname, size=560):
    W = H = size
    img = Image.new("RGB", (W, H), (248, 248, 246))
    draw = ImageDraw.Draw(img)
    if view in ("front", "back"):
        sx, sy, sz = 0, 1, 2
    else:
        sx, sy, sz = 2, 1, 0
    xs, ys, zs = centroid[:, sx], centroid[:, sy], centroid[:, sz]
    pad = 0.10
    minx, maxx = xs.min() - pad, xs.max() + pad
    miny, maxy = ys.min() - pad, ys.max() + pad
    sc = min(W / (maxx - minx), H / (maxy - miny)) * 0.92
    ox, oy = W / 2, H / 2
    vdir = {"front": np.array([0, 0, 1.0]), "back": np.array([0, 0, -1.0]),
            "left": np.array([-1, 0, 0.0]), "right": np.array([1, 0, 0.0])}[view]
    cols = build_colors(mode)
    shade = np.clip(tri_nrm.mean(axis=1) @ vdir, 0, 1) * 0.55 + 0.45
    zdir = 1.0 if view in ("front", "right") else -1.0
    order_t = np.argsort(zs * zdir)
    for fi in order_t:
        tri = tri_pos[fi]
        p2 = [((tri[j][sx] - (minx + maxx) / 2) * sc + ox,
                H - ((tri[j][sy] - (miny + maxy) / 2) * sc + oy)) for j in range(3)]
        if mode == "shaded":
            base = np.array([246, 246, 244]) * shade[fi]
            col = tuple(int(c) for c in base)
        else:
            col = tuple(int(c * (0.55 + 0.45 * shade[fi])) for c in cols[fi])
        draw.polygon(p2, fill=col)
    img.save(f"{OUT}/{fname}")
    print("render:", fname)


for v in ("front", "back", "left", "right"):
    render(v, "shaded", f"sombra-{v}.png")
    render(v, "print", f"estampado-{v}.png")
render("front", "sleeves", "mangas-front.png")
render("back", "sleeves", "mangas-back.png")
print("LISTO")
