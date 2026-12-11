"use client";

/**
 * LÁMINA DE PRESENTACIÓN DEL DISEÑO — FERREIRA CUSTOM STUDIO.
 *
 * Compone una única imagen PNG con la referencia visual del diseño del
 * cliente: vista frontal y trasera de la MISMA personalización (capturas
 * del renderer real del visor, con color de tela, estampados, escala y
 * rotación tal como están en el editor) sobre fondo limpio, más una
 * ficha de producto con los datos (MODELO · COLOR · TALLA · MARCA).
 *
 * La estética replica la identidad de la tienda: lienzo claro, tinta
 * negra, líneas finas (--hairline), tipografía de catálogo en mayúsculas
 * con tracking (Archivo, la pila del sitio) y la caligrafía de marca
 * (Signature Brush) para FERREIRA. La prenda es la protagonista.
 *
 * El JSON de producción sigue existiendo internamente (export.ts);
 * al cliente solo se le entrega esta imagen como referencia visual.
 */

import type { GarmentConfig } from "@/types/customizer";
import { fabricPalette } from "@/config/garments";

/** Anchura de cada captura 3D (px). Buena resolución sin fundir WebGL. */
const SHOT_PX = 900;

/* Identidad de la tienda, fijada en canvas (no depende del tema activo):
   la lámina es un artefacto de marca sobre fondo claro, como el packshot. */
const INK = "#000000";
const MUTED = "#6f6f6f";
const HAIRLINE = "#e4e4e2";
const FONT_BODY = '"Archivo", "Helvetica Neue", Arial, sans-serif';
const FONT_BRAND = '"Signature Brush", cursive';

/** Acento caligráfico de la marca, reemplazable en pruebas (inyectado). */
let brandFontOverride: string | null = null;
export function setBrandFontOverride(css: string | null): void {
  brandFontOverride = css;
}
function brandFont(): string {
  return brandFontOverride ?? FONT_BRAND;
}

/** NOMBRE COMERCIAL del modelo para la ficha. */
export function garmentDisplayName(g: GarmentConfig): string {
  const map: Record<string, string> = {
    classic: "Clásica",
    oversized: "Oversize",
    polo: "Polo",
    kids: "Kids",
  };
  return map[g.id] ?? g.name;
}

/** Nombre de color de tela más representativo (paleta o HEX). */
export function colorDisplayName(color: string): string {
  const hit = fabricPalette.find(
    (c) => c.hex.toLowerCase() === color.toLowerCase(),
  );
  if (hit) return hit.name;
  return color.toUpperCase();
}

/** Nombre de archivo descriptivo: ferreira-diseno-clasica-M.png */
export function presentationFileName(g: GarmentConfig, size: string): string {
  const map: Record<string, string> = { classic: "clasica", oversized: "oversize", polo: "polo" };
  const id = map[g.id] ?? g.id;
  return `ferreira-diseno-${id}-${size.toLowerCase()}.png`;
}

/** Captura del renderer a resolución de lámina (reexport auxiliar). */
export const SHOT_SIZE = SHOT_PX;

function loadImg(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("No se pudo decodificar la captura"));
    img.src = dataUrl;
  });
}

/** Texto en mayúsculas con tracking manual (letter-spacing de canvas). */
function drawTracked(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  opts: {
    size: number;
    weight?: number;
    tracking?: number; // em
    color?: string;
    align?: CanvasTextAlign;
  },
): void {
  const {
    size,
    weight = 500,
    tracking = 0.08,
    color = INK,
    align = "left",
  } = opts;
  const upper = text.toUpperCase();
  ctx.font = `${weight} ${size}px ${FONT_BODY}`;
  ctx.fillStyle = color;
  const gap = tracking * size;
  const chars = [...upper];
  let startX = x;
  const total =
    chars.reduce((acc, ch) => acc + ctx.measureText(ch).width, 0) +
    gap * (chars.length - 1);
  if (align === "center") startX = x - total / 2;
  if (align === "right") startX = x - total;
  ctx.textAlign = "left";
  let cursor = startX;
  for (const ch of chars) {
    ctx.fillText(ch, cursor, y);
    cursor += ctx.measureText(ch).width + gap;
  }
}

/**
 * Compone la lámina completa: 1920×1280 px, fondo claro, dos vistas
 * (capturas PNG transparentes del renderer) y ficha de datos.
 */
export async function composePresentationImage(params: {
  front: string;
  back: string;
  garment: GarmentConfig;
  size: string;
  color: string;
}): Promise<Blob> {
  const { front, back, garment, size, color } = params;
  const [imgFront, imgBack] = await Promise.all([loadImg(front), loadImg(back)]);

  const W = 1920;
  const H = 1280;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo crear el lienzo");

  // fondo limpio de packshot
  ctx.fillStyle = "#fafafa";
  ctx.fillRect(0, 0, W, H);

  /* ── zona de producto: dos vistas centradas ────────────────────────── */
  const stageTop = 70;
  const stageH = 860;
  const cellW = W / 2;
  const drawView = (img: HTMLImageElement, cx: number) => {
    const k = Math.min((cellW * 0.86) / img.width, (stageH * 0.94) / img.height);
    const w = img.width * k;
    const h = img.height * k;
    ctx.drawImage(img, cx - w / 2, stageTop + (stageH - h) / 2, w, h);
  };
  drawView(imgFront, W * 0.27);
  drawView(imgBack, W * 0.73);

  // etiquetas pequeñas de vista, bajo cada prenda
  const labelY = stageTop + stageH - 10;
  drawTracked(ctx, "Frente", W * 0.27, labelY, {
    size: 24,
    tracking: 0.18,
    color: MUTED,
    align: "center",
  });
  drawTracked(ctx, "Espalda", W * 0.73, labelY, {
    size: 24,
    tracking: 0.18,
    color: MUTED,
    align: "center",
  });

  /* ── ficha de detalles ─────────────────────────────────────────────── */
  const cardTop = stageTop + stageH + 16; // ~946
  const cardH = H - cardTop - 56;
  const pad = 46;
  const cardX = pad;
  const cardW = W - pad * 2;
  ctx.strokeStyle = HAIRLINE;
  ctx.lineWidth = 1;
  ctx.strokeRect(cardX, cardTop, cardW, cardH);

  const name = garmentDisplayName(garment);
  const colorName = colorDisplayName(color);
  const fields: [string, string][] = [
    ["Modelo", name],
    ["Color", colorName],
    ["Talla", size],
  ];
  const innerPad = 34;
  const colW = (cardW - innerPad * 2) / fields.length;
  fields.forEach(([k, v], i) => {
    const bx = cardX + innerPad + colW * i;
    drawTracked(ctx, k, bx, cardTop + 64, {
      size: 22,
      tracking: 0.16,
      color: MUTED,
    });
    if (k === "Color") {
      const swatch = 30;
      ctx.fillStyle = color;
      ctx.fillRect(bx, cardTop + 92, swatch, swatch);
      ctx.strokeStyle = HAIRLINE;
      ctx.strokeRect(bx, cardTop + 92, swatch, swatch);
      drawTracked(ctx, v, bx + swatch + 16, cardTop + 116, {
        size: 30,
        weight: 700,
        tracking: 0.08,
      });
    } else {
      drawTracked(ctx, v, bx, cardTop + 122, {
        size: 30,
        weight: 700,
        tracking: 0.08,
      });
    }
    if (i > 0) {
      const sepX = bx - innerPad / 2;
      ctx.beginPath();
      ctx.strokeStyle = HAIRLINE;
      ctx.moveTo(sepX - 8, cardTop + 26);
      ctx.lineTo(sepX - 8, cardTop + cardH - 26);
      ctx.stroke();
    }
  });

  // MARCA — FERREIRA caligráfica en el interior derecho de la ficha
  ctx.font = `58px ${brandFont()}`;
  ctx.fillStyle = INK;
  ctx.textAlign = "right";
  ctx.fillText("FERREIRA", cardX + cardW - innerPad, cardTop + 84);
  ctx.textAlign = "left";
  drawTracked(ctx, "Custom Studio", cardX + innerPad, cardTop + cardH - 30, {
    size: 18,
    tracking: 0.22,
    color: MUTED,
  });

  // micro título de sesión arriba, centrado
  const date = new Date().toLocaleDateString("es-PY", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  drawTracked(ctx, `Diseño personalizado — ${date}`, W / 2, 44, {
    size: 20,
    tracking: 0.22,
    color: MUTED,
    align: "center",
  });
  ctx.beginPath();
  ctx.strokeStyle = HAIRLINE;
  ctx.moveTo(pad, 60);
  ctx.lineTo(W - pad, 60);
  ctx.stroke();

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("No se pudo exportar el PNG"))),
      "image/png",
    );
  });
}
