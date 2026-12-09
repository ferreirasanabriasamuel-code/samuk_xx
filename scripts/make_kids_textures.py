#!/usr/bin/env python3
"""Texturas de tela para la prenda KIDS de FERREIRA.

El FBX original trae materiales Phong con color plano #cccccc y mapas
AmbientColor (no soportados por three/GLB): las texturas de tela se
generan aquí, con las mismas señas de los otros modelos (2048² JPEG):

  - kids-fabric.jpg    base: blanco de tela con tejido sutil
  - kids-normal.jpg    normal map suave derivado del tejido
  - kids-mr.jpg        metallic-roughness: metal 0, roughness ~0.9

Se guardan junto al pipeline Node en scripts/kids-textures/.
"""
import numpy as np
from PIL import Image

OUT = "/home/z/my-project/samuk_xx/scripts/kids-textures"
import os

os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(42)
S = 2048

# ── base: blanco de tela con trama de tejido ──────────────────────────
base = np.full((S, S, 3), 244, dtype=np.float32)  # #f4f4f2
# trama: líneas finas alternadas (tejido plano jersey)
yy, xx = np.mgrid[0:S, 0:S]
weave = (((yy % 4) < 2).astype(np.float32) + ((xx % 4) < 2).astype(np.float32)) / 2
base += (weave[..., None] - 0.5) * 10.0  # ±5 de contraste de hilo
# variación de hilo de baja frecuencia (nubes suaves de tono)
noise = rng.normal(0, 1, (16, 16))
# interpolación suave a resolución completa
big = np.kron(noise, np.ones((S // 16, S // 16)))[:S, :S]
big = big[:S, :S]
big = (big - big.min()) / (big.max() - big.min() + 1e-6)
base += (big[:S, :S, None] - 0.5) * 9.0
base = np.clip(base, 232, 252).astype(np.uint8)
Image.fromarray(base).save(f"{OUT}/kids-fabric.jpg", quality=90)

# ── normal map: derivadas del relieve del mismo tejido ────────────────
# relieve: rejilla suave de tejido (coseno), altura B
S2 = 512
yy2, xx2 = np.mgrid[0:S2, 0:S2].astype(np.float32)
h = (np.sin(yy2 * np.pi / 2) * 0.5 + np.sin(xx2 * np.pi / 2) * 0.5) * 0.5
B = 0.8
dx = np.gradient(h, axis=1) * B
dy = np.gradient(h, axis=0) * B
nz = np.ones_like(h)
n = np.sqrt(dx * dx + dy * dy + nz * nz)
nxn = dx / n
nyn = dy / n
nzn = nz / n
normal = np.stack([
    ((nxn * 0.5 + 0.5) * 255),
    ((nyn * 0.5 + 0.5) * 255),
    ((nzn * 0.5 + 0.5) * 255),
], axis=-1).astype(np.uint8)
Image.fromarray(normal).resize((S, S), Image.BILINEAR).save(f"{OUT}/kids-normal.jpg", quality=90)

# ── metallic-roughness: G = roughness, B = metal ─────────────────────
mr = np.zeros((512, 512, 3), dtype=np.uint8)
mr[..., 0] = 255  # R (unused, se lanza en MR)
mr[..., 1] = 230  # G roughness ~0.9
mr[..., 2] = 0  # B metal 0
Image.fromarray(mr).save(f"{OUT}/kids-mr.jpg", quality=90)
print("texturas listas en", OUT)
