#!/usr/bin/env python3
"""Deriva la config KIDS definitiva para el modelo de TRES MALLAS
(remera-kids-prueba.glb, export Blender del Hi_T-shirt.fbx original).

Replica EXACTAMENTE la matemática del nuevo geometry.ts:
  1. Lee las 3 primitivas (Collar_Stand / Base / Patch) con sus índices.
  2. Aplica la matriz mundo del nodo (t=[0.017,12.8977,-0.2356],
     r=X+90°, s=0.01) — rotación para normales con normalización.
  3. Normaliza: escala UNIFORME k = altura_objetivo / altura_real,
     centrado en el bbox mundo (convención de classic/oversize).
  4. Clasifica caras (misma fórmula que classifyFace de geometry.ts).
  5. Frames de mangas por PCA del dobladillo (mismo método que
     scripts/inspect_kids_glb.py del modelo anterior).
  6. Zonas de impresión VALIDADAS por cobertura de triángulos.
  7. Landmarks + conteos por región.
  8. Render software (z-buffer) de frente/espalda/laterales con mapa
     de regiones → validación visual de la clasificación.

Produce /tmp/kids-3mallas/: config-kids-3mallas.json + renders PNG.
"""
import json
import os
import struct

import numpy as np
from PIL import Image, ImageDraw

# Raíz del repo (este script vive en <repo>/scripts/) y salidas a /tmp.
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PATH = f"{ROOT}/public/models/remera-kids-prueba.glb"
OUT = "/tmp/kids-3mallas"
os.makedirs(OUT, exist_ok=True)

# Altura de presentación (mismo tamaño en pantalla que la config Kids anterior)
TARGET_HEIGHT = 1.32


def parse_glb(path):
    with open(path, "rb") as f:
        data = f.read()
    magic, ver, length = struct.unpack("<4sII", data[:12])
    assert magic == b"glTF", magic
    pos = 12
    js, blob = None, b""
    while pos < length:
        clen, ctype = struct.unpack("<II", data[pos:pos + 8])
        if ctype == 0x4E4F534A:
            js = json.loads(data[pos + 8:pos + 8 + clen].decode())
        elif ctype == 0x004E4942:
            blob = data[pos + 8:pos + 8 + clen]
        pos += 8 + clen + ((4 - clen % 4) % 4)
    return js, blob


gltf, blob = parse_glb(PATH)
acc = gltf["accessors"]


def read_acc(ai):
    a = acc[ai]
    v = gltf["bufferViews"][a["bufferView"]]
    off = v["byteOffset"] + a.get("byteOffset", 0)
    dt = {5120: "i1", 5121: "u1", 5122: "i2", 5123: "u2", 5125: "u4", 5126: "f4"}[a["componentType"]]
    ncomp = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[a["type"]]
    arr = np.frombuffer(blob, dtype=dt, count=a["count"] * ncomp, offset=off)
    return arr.reshape(a["count"], ncomp).astype(np.float64)


# ── 1. Las tres primitivas ─────────────────────────────────────────────
mesh = gltf["meshes"][0]
node = gltf["nodes"][0]
prims = []
for p in mesh["primitives"]:
    pos = read_acc(p["attributes"]["POSITION"])
    nrm = read_acc(p["attributes"]["NORMAL"])
    idx = read_acc(p["indices"]).astype(np.int64).reshape(-1, 3)
    mat_name = gltf["materials"][p["material"]]["name"]
    prims.append((mat_name, pos, nrm, idx))
    print(f"primitiva: {mat_name:42s} verts={len(pos):6d} tris={len(idx):6d}")
total_tris = sum(len(p[3]) for p in prims)
print(f"TOTAL triángulos: {total_tris} | vértices: {sum(len(p[1]) for p in prims)}")


# ── 2. Matriz mundo del nodo (T·R·S, como THREE.Matrix4.compose) ───────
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
    ])  # 3x3 de rotación


t_node = np.array(node.get("translation", [0, 0, 0]), dtype=np.float64)
q_node = np.array(node.get("rotation", [0, 0, 0, 1]), dtype=np.float64)
s_node = np.array(node.get("scale", [1, 1, 1]), dtype=np.float64)
R = quat_to_mat(q_node)
print("nodo: t=", t_node.tolist(), "r=", q_node.tolist(), "s=", s_node.tolist())

# aplica T·R·S a posiciones y R (normalizada) a normales — escala uniforme
# no altera la dirección de las normales
positions, normals, indices, tri_prim = [], [], [], []
voff = 0
for i, (name, pos, nrm, idx) in enumerate(prims):
    positions.append(pos * s_node @ R.T + t_node)
    normals.append(nrm @ R.T)  # rotación pura para normales
    indices.append(idx + voff)
    tri_prim.append(np.full(len(idx), i, dtype=np.int64))
    voff += len(pos)
position = np.vstack(positions)
normal = np.vstack(normals)
index = np.vstack(indices)
tri_prim = np.concatenate(tri_prim)
nrm_len = np.linalg.norm(normal, axis=1, keepdims=True)
normal = normal / np.where(nrm_len == 0, 1, nrm_len)  # normalizadas (por si acaso)

print(f"mundo: {position.min(axis=0).round(4).tolist()} → {position.max(axis=0).round(4).tolist()}")
print(f"tamaño mundo: {(position.max(axis=0) - position.min(axis=0)).round(4).tolist()}")

# ── Orientación frente/espalda: evidencia del Patch (etiqueta trasera) ─
patch = prims[2][1] * s_node @ R.T + t_node
collar = prims[0][1] * s_node @ R.T + t_node
print("Patch (etiqueta) mundo: X", patch[:, 0].round(3).tolist()[:3], "... Z",
      patch[:, 2].min().round(3), patch[:, 2].max().round(3), "Y",
      patch[:, 1].min().round(3), patch[:, 1].max().round(3))
# el cuello: ¿dónde cae el borde frontal (bajada del canesú)?
front_edge = collar[collar[:, 2] > collar[:, 2].max() - 0.05]
back_edge = collar[collar[:, 2] < collar[:, 2].min() + 0.05]
print(f"cuello: borde frontal Y máx={front_edge[:, 1].max():.3f} · borde trasero Y máx={back_edge[:, 1].max():.3f}")

# ── 3. Normalización: escala uniforme + centrado en el origen ─────────
mn, mx = position.min(axis=0), position.max(axis=0)
center = (mn + mx) / 2
k = TARGET_HEIGHT / (mx[1] - mn[1])  # UNIFORME (altura de referencia)
print(f"normalización: k={k:.6f} (uniforme), centro={center.round(4).tolist()}")
position_n = (position - center) * k
normal_n = normal  # la escala uniforme no cambia normales
mn_n, mx_n = position_n.min(axis=0), position_n.max(axis=0)
print(f"espacio canónico: {mn_n.round(4).tolist()} → {mx_n.round(4).tolist()}")
print(f"tamaño canónico: {(mx_n - mn_n).round(4).tolist()}")

# ── 4. Clasificación de caras (FÓRMULA EXACTA de geometry.ts) ──────────
tri_pos = position_n[index]
centroid = tri_pos.mean(axis=1)
tri_nrm = normal_n[index]
nz = tri_nrm[:, :, 2].mean(axis=1)
cx_abs = np.abs(centroid[:, 0])

# xThreshold: punto de sisa (axila). Las mangas del Hi_T-shirt cuelgan
# casi verticales a los lados: en la mitad INFERIOR de la prenda la
# distribución de |cx| de las caras frontales es BIMODAL (torso / tubo de
# manga) y el valle entre ambos montones es la sisa real.
def ascii_hist(vals, bins, rng, label):
    h, e = np.histogram(vals, bins=bins, range=rng)
    print(f"\n{label}")
    for i in range(0, bins, 2):
        lo, hi = e[i], e[i + 1]
        bar = "#" * int(60 * h[i:i + 2].sum() / max(h.max(), 1))
        if h[i:i + 2].sum() > 0 or i % 10 == 0:
            print(f"  {lo:5.3f}–{hi:5.3f} {bar} {h[i:i+2].sum()}")
    return h, e


f_all = (centroid[:, 2] > 0) & (nz > 0.3)
h_lo, e_lo = ascii_hist(cx_abs[f_all & (centroid[:, 1] < 0.0)], 140, (0, mx_n[0]),
                        "histograma |cx| frontales, MITAD INFERIOR (y<0):")
h_hi, e_hi = ascii_hist(cx_abs[f_all & (centroid[:, 1] >= 0.0)], 140, (0, mx_n[0]),
                        "histograma |cx| frontales, MITAD SUPERIOR (y≥0):")
print("\npercentiles |cx| frontales:",
      {p: round(float(np.percentile(cx_abs[f_all], p)), 4) for p in (50, 75, 90, 95, 99)})
# umbral: la SISA. La mitad inferior muestra el torso hasta ≈0.37 y un
# vacío hasta el tubo de manga (≈0.48); en la MITAD SUPERIOR el hombro
# del torso llega hasta ≈0.45 y la manga arranca justo después. El valle
# de densidad en 0.40–0.52 de la mitad superior ES la costura de sisa:
# ahí se separan hombro (frente) y tubo de manga (manga).
dens_hi = h_hi.astype(float)
win_lo = int(np.searchsorted(e_hi, 0.40))
win_hi = int(np.searchsorted(e_hi, 0.52))
seam_bin = win_lo + int(np.argmin(dens_hi[win_lo:win_hi]))
x_threshold = round(float((e_hi[seam_bin] + e_hi[seam_bin + 1]) / 2), 4)
print(f"\nxThreshold (valle de la costura hombro/manga, mitad superior): {x_threshold}")
# auditorías de sanidad de la sisa
gap_lo = f_all & (centroid[:, 1] < 0.0) & (cx_abs >= x_threshold) & (cx_abs < 0.45)
print(f"caras frontales inferiores en {x_threshold}..0.45: {int(gap_lo.sum())} (deben ser ~0)")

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
print("conteo por región:", counts, "| suma:", sum(counts.values()))

# por primitiva: ¿a dónde fue cada malla?
for i, (name, *_rest) in enumerate(prims):
    m = tri_prim == i
    print(f"  {name:42s} →", {
        "front": int((front & m).sum()), "back": int((back & m).sum()),
        "sleeveL": int((sleeveL & m).sum()), "sleeveR": int((sleeveR & m).sum()),
        "interior": int((interior & m).sum()),
    })

# ── 5. Frames de mangas por PCA (método del proyecto) ────────────────────
# IMPORTANTE: sRange/cRange se miden RELATIVOS AL ANCLA (dobladillo), igual
# que projectPrintUv de geometry.ts (rx = x - anchor[0]...). Así el espacio
# de impresión de la manga cubre exactamente la manga: v=0 dobladillo,
# v=1 hombro.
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
    s0 = (pts - m) @ aHat
    hem = pts[s0 < np.percentile(s0, 8)]  # dobladillo: s mínimo
    anchor = hem.mean(axis=0)
    # s/c RELATIVOS AL ANCLA (consistente con el runtime)
    rel = pts - anchor
    s = rel @ aHat
    c = rel @ cHat
    return {
        "anchor": [round(float(anchor[0]), 5), round(float(anchor[1]), 5)],
        "aHat": [round(float(aHat[0]), 5), round(float(aHat[1]), 5)],
        "cHat": [round(float(cHat[0]), 5), round(float(cHat[1]), 5)],
        "sRange": [round(float(s.min()), 5), round(float(s.max()), 5)],
        "cRange": [round(float(c.min()), 5), round(float(c.max()), 5)],
    }, float(np.linalg.eigh(cov)[0][np.argmin(evals)] / np.max(evals))


frameL, aspectL = sleeve_frame(sleeveL, True)
frameR, aspectR = sleeve_frame(sleeveR, False)
print("frameL:", frameL, f"(anisotropía PCA {aspectL:.3f})")
print("frameR:", frameR, f"(anisotropía PCA {aspectR:.3f})")

# ── 6. Zonas + cobertura (misma métrica de validación del proyecto) ────
projection = {"x0": float(mn_n[0]), "x1": float(mx_n[0]),
              "y0": float(mn_n[1]), "y1": float(mx_n[1])}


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


def coverage(surface, zone):
    u, v = uv_of(surface)
    mask = {"front": front, "back": back, "sleeveL": sleeveL, "sleeveR": sleeveR}[surface]
    inside = mask & (u >= zone[0]) & (u <= zone[2]) & (v >= zone[1]) & (v <= zone[3])
    return inside.sum() / max(mask.sum(), 1)


# zonas: frente/espalda = ancho del torso (u derivado del xThreshold, igual
# que la config kids anterior), v barrido para máxima zona con cobertura ≥0.85
def find_zone(surface, u_cands, v_cands):
    best, best_area, best_cov = None, 0, 0
    for u0, u1 in u_cands:
        for v0, v1 in v_cands:
            zone = [float(round(u0, 4)), float(round(v0, 4)), float(round(u1, 4)), float(round(v1, 4))]
            cov = coverage(surface, zone)
            if cov >= 0.85 and (u1 - u0) * (v1 - v0) > best_area:
                best, best_area, best_cov = zone, (u1 - u0) * (v1 - v0), cov
    return best, best_cov


print("\n— búsqueda de zonas —")
# u del torso: |x| <= xThreshold (las mangas tienen su propia superficie)
u_right = (x_threshold - projection["x0"]) / (projection["x1"] - projection["x0"])
u_left = 1 - u_right
u_c = [(u_left, u_right)]
# v: barrido con tope en el ribete del cuello — frente hasta 0.86 (bajo
# el cuello) y espalda hasta 0.95 (cubre el canesú alto, como la config
# kids anterior con v1=0.99); margen sobre el dobladillo v0>=0.02
v_f = [(v0, v0 + h) for v0 in np.arange(0.02, 0.36, 0.02) for h in np.arange(0.40, 0.90, 0.04)
       if v0 + h <= 0.86 + 1e-9]
v_b = [(v0, v0 + h) for v0 in np.arange(0.0, 0.36, 0.02) for h in np.arange(0.40, 1.00, 0.04)
       if v0 + h <= 0.95 + 1e-9]
zoneF, covF = find_zone("front", u_c, v_f)
zoneB, covB = find_zone("back", u_c, v_b)
print(f"zona frente: {zoneF} cobertura {covF:.3f}")
print(f"zona espalda: {zoneB} cobertura {covB:.3f}")

# mangas: zona completa del marco (v=0 dobladillo → v=1 hombro)
zoneSL = [0.0, 0.0, 1.0, 1.0]
zoneSR = [0.0, 0.0, 1.0, 1.0]
cSL = coverage("sleeveL", zoneSL)
cSR = coverage("sleeveR", zoneSR)
print(f"zonas mangas: [0,0,1,1] cobertura L={cSL:.3f} R={cSR:.3f}")

# ── 7. Landmarks ────────────────────────────────────────────────────────
neck_y = float(np.percentile(centroid[:, 1], 97))
hem_y = float(np.percentile(centroid[:, 1], 3))
torso_half = float(np.percentile(np.abs(centroid[~is_sleeve, 0]), 95))
print("landmarks:", {"neckY": round(neck_y, 4), "hemY": round(hem_y, 4),
                     "torsoHalfWidth": round(torso_half, 4)})

# ── Config completa ─────────────────────────────────────────────────────
config = {
    "id": "kids",
    "name": "Remera kids",
    "model": "models/remera-kids-prueba.glb",
    "normalize": {"height": TARGET_HEIGHT},
    "xThreshold": x_threshold,
    "projection": {kk: round(float(vv), 4) for kk, vv in projection.items()},
    "bounds": {
        "min": [round(float(x), 4) for x in mn_n],
        "max": [round(float(x), 4) for x in mx_n],
        "size": [round(float(x), 4) for x in (mx_n - mn_n)],
    },
    "landmarks": {"neckY": round(neck_y, 4), "hemY": round(hem_y, 4),
                  "torsoHalfWidth": round(torso_half, 4)},
    "faceCounts": counts,
    "surfaces": {
        "front": {"zone": zoneF},
        "back": {"zone": zoneB},
        "sleeveL": {"zone": zoneSL, "frame": frameL},
        "sleeveR": {"zone": zoneSR, "frame": frameR},
    },
    "sizes": ["6", "8", "10", "12", "14", "16"],
    "zoneCoverage": {"front": round(coverage("front", zoneF), 3),
                     "back": round(coverage("back", zoneB), 3),
                     "sleeveL": round(cSL, 3), "sleeveR": round(cSR, 3)},
    "_auditoria": {
        "triangulos": total_tris,
        "primitivas": [ {"material": p[0], "tris": len(p[3])} for p in prims ],
        "tamaño_mundo": [round(float(x), 4) for x in (mx - mn)],
        "escala_uniforme": round(float(k), 6),
    },
}
with open(f"{OUT}/config-kids-3mallas.json", "w") as f:
    json.dump(config, f, indent=2, ensure_ascii=False)
print("\nconfig guardada:", f"{OUT}/config-kids-3mallas.json")

# ── 8. Render software: mapa de regiones + modelo blanco ────────────────
REGION_COLORS = {
    "outerFront": (200, 30, 30), "outerBack": (30, 60, 200),
    "sleeveL": (30, 160, 60), "sleeveR": (160, 120, 30),
    "interior": (150, 150, 150),
}
region_of = np.empty(len(centroid), dtype=object)
region_of[front] = "outerFront"
region_of[back] = "outerBack"
region_of[sleeveL] = "sleeveL"
region_of[sleeveR] = "sleeveR"
region_of[interior] = "interior"


def render(view, fname, size=520, map_mode=True):
    """Vista ortográfica con z-buffer. view: 'front'|'back'|'left'|'right'."""
    W = H = size
    img = Image.new("RGB", (W, H), (245, 245, 243))
    draw = ImageDraw.Draw(img)
    # ejes de pantalla según vista
    if view in ("front", "back"):
        sx, sy, sz = 0, 1, 2
    else:
        sx, sy, sz = 2, 1, 0
    xs = centroid[:, sx]
    ys = centroid[:, sy]
    zs = centroid[:, sz]
    # margen del encuadre
    pad = 0.06
    minx, maxx = xs.min() - pad * 2, xs.max() + pad * 2
    miny, maxy = ys.min() - pad * 2, ys.max() + pad * 2
    sxscale = W / (maxx - minx)
    syscale = H / (maxy - miny)
    sc = min(sxscale, syscale) * 0.94
    ox, oy = W / 2, H / 2

    def to_px(P):
        return ((P[sx] - (minx + maxx) / 2) * sc + ox,
                H - ((P[sy] - (miny + maxy) / 2) * sc + oy))

    zbuf = np.full((H, W), np.inf)
    if view == "front":
        zdir = 1.0   # cámara en +Z mirando -Z → más cerca = z MAYOR
    elif view == "back":
        zdir = -1.0
    elif view == "left":
        zdir = -1.0
    else:
        zdir = 1.0
    # pintor lejano→cercano (orden por centroide); sin test de z-buffer:
    # el orden global es suficiente para una malla cerrada opaca
    order_t = np.argsort(zs * zdir)
    for fi in order_t:
        tri = tri_pos[fi]
        p2 = [to_px(tri[k]) for k in range(3)]
        # bbox del triángulo (para el z-buffer aproximado por área)
        xs_t = [p[0] for p in p2]
        ys_t = [p[1] for p in p2]
        x0, x1 = max(int(min(xs_t)), 0), min(int(max(xs_t)) + 1, W)
        y0, y1 = max(int(min(ys_t)), 0), min(int(max(ys_t)) + 1, H)
        if x1 <= x0 or y1 <= y0:
            continue
        col = REGION_COLORS[region_of[fi]] if map_mode else (245, 245, 245)
        zc = zs[fi] * zdir
        # sólo saltar si TODO el bbox ya está cubierto por algo más cercano
        zb = zbuf[y0:y1, x0:x1]
        if zb.size and np.isfinite(zb.min()) and zc < float(zb.min()) - 0.03:
            continue
        draw.polygon(p2, fill=col)
        zbuf[y0:y1, x0:x1] = np.minimum(zb, zc)
    img.save(f"{OUT}/{fname}")
    print("render:", fname)


for v in ("front", "back", "left", "right"):
    render(v, f"regiones-{v}.png", map_mode=True)

print("\nLISTO")
