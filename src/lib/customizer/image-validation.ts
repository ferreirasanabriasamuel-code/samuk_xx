"use client";

/**
 * VALIDACIÓN DE PNG — los archivos del cliente entran intactos.
 *
 * Reglas: solo PNG, ≤ 10 MB, decodificable, 32–4096 px por lado. Se conserva
 * el PNG original (dataURL sin re-codificar) y se genera una miniatura de
 * trabajo para los paneles. El archivo original jamás se modifica.
 */

import type { DesignAsset, ValidationResult } from "@/types/customizer";

const MAX_BYTES = 10 * 1024 * 1024;
const MIN_DIM = 32;
const MAX_DIM = 4096;

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.onerror = () => reject(fr.error);
    fr.readAsDataURL(file);
  });
}

function makeThumb(dataUrl: string, w: number, h: number): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const max = 256;
      const scale = Math.min(1, max / Math.max(w, h));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(w * scale));
      c.height = Math.max(1, Math.round(h * scale));
      const ctx = c.getContext("2d");
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, c.width, c.height);
      try {
        resolve(c.toDataURL("image/png"));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export async function validateImageFile(file: File): Promise<ValidationResult> {
  const isPng = file.type === "image/png" || /\.png$/i.test(file.name);
  if (!isPng) {
    return { ok: false, error: "Solo se aceptan archivos PNG." };
  }
  if (file.size > MAX_BYTES) {
    return { ok: false, error: "El archivo supera los 10 MB." };
  }
  if (file.size === 0) {
    return { ok: false, error: "El archivo está vacío." };
  }
  const dataUrl = await readAsDataUrl(file);
  const dims = await new Promise<{ w: number; h: number } | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
  if (!dims) {
    return { ok: false, error: "El PNG no se pudo leer: puede estar corrupto." };
  }
  if (dims.w < MIN_DIM || dims.h < MIN_DIM) {
    return { ok: false, error: `Muy pequeño (${dims.w}×${dims.h} px): el mínimo es ${MIN_DIM} px.` };
  }
  if (dims.w > MAX_DIM || dims.h > MAX_DIM) {
    return { ok: false, error: `Muy grande (${dims.w}×${dims.h} px): el máximo es ${MAX_DIM} px.` };
  }
  const thumb = await makeThumb(dataUrl, dims.w, dims.h);
  const asset: DesignAsset = {
    id: `asset_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    name: file.name,
    width: dims.w,
    height: dims.h,
    dataUrl,
    thumb,
    bytes: file.size,
  };
  return { ok: true, asset };
}
