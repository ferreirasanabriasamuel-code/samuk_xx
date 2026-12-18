/** Archivo histórico de presentación de Flive Design. Conservado para reutilización futura. */
"use client";

/**
 * LÁMINA DE PRESENTACIÓN DEL DISEÑO — FLIVE DESIGN.
 *
 * Compone una única imagen PNG con la referencia visual del diseño del
 * cliente: vista frontal y trasera de la MISMA personalización (capturas
 * del renderer real del visor, con color de tela, estampados, escala y
 * rotación tal como están en el editor) sobre fondo limpio, más una
 * ficha de producto con los datos (MODELO · COLOR · TALLA · MARCA).
 *
 * La estética replica la identidad de la tienda: lienzo claro, tinta
 * negra, líneas finas (--hairline), tipografía de catálogo en mayúsculas
 * con tracking (Archivo, la pila del sitio) y la tipografía gráfica de marca
 * (Sprite Graffiti) para FLIVE DESIGN. La prenda es la protagonista.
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
const INK = "#ffffff";
const MUTED = "#a3a3a3";
const HAIRLINE = "#303030";
const FONT_BODY = '"Archivo", "Helvetica Neue", Arial, sans-serif';
const FONT_BRAND = '"Sprite Graffiti", cursive';
const FONT_SCRIPT = '"Brittany Signature", cursive';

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
  return `flive-diseno-${id}-${size.toLowerCase()}.png`;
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

  // La lámina de presentación usa siempre la identidad oscura de Flive.
  ctx.fillStyle = "#080808";
  ctx.fillRect(0, 0, W, H);
  await Promise.all([
    document.fonts.load(`86px ${brandFont()}`),
    document.fonts.load(`30px ${FONT_SCRIPT}`),
  ]);

  const pad = 46;

  /* ── encabezado de marca ─────────────────────────────────────────── */
  // El encabezado se mide como una sola composición para centrarlo
  // ópticamente en el lienzo, sin depender de posiciones aproximadas.
  const eyebrow = "DISEÑÁ TU";
  const eyebrowSize = 26;
  const eyebrowGap = eyebrowSize * 0.22;
  ctx.font = `500 ${eyebrowSize}px ${FONT_BODY}`;
  const eyebrowWidth =
    [...eyebrow].reduce((sum, ch) => sum + ctx.measureText(ch).width, 0) +
    eyebrowGap * (eyebrow.length - 1);
  ctx.font = `86px ${brandFont()}`;
  const logoWidth = ctx.measureText("FLIVE").width;
  const headerGap = 24;
  const headerStart = (W - eyebrowWidth - headerGap - logoWidth) / 2;
  drawTracked(ctx, eyebrow, headerStart + eyebrowWidth, 76, {
    size: eyebrowSize,
    tracking: 0.22,
    color: INK,
    align: "right",
  });
  ctx.font = `86px ${brandFont()}`;
  ctx.fillStyle = INK;
  ctx.textAlign = "left";
  ctx.fillText("Flive", headerStart + eyebrowWidth + headerGap, 83);
  ctx.beginPath();
  ctx.strokeStyle = HAIRLINE;
  ctx.lineWidth = 1;
  ctx.moveTo(pad, 50);
  ctx.lineTo(W / 2 - 360, 50);
  ctx.moveTo(W / 2 + 250, 50);
  ctx.lineTo(W - pad, 50);
  ctx.stroke();

  /* ── zona de producto: dos vistas centradas ──────────────────────── */
  const stageTop = 112;
  const stageH = 790;
  const cellW = W / 2;
  const drawView = (img: HTMLImageElement, cx: number) => {
    const k = Math.min((cellW * 0.86) / img.width, (stageH * 0.94) / img.height);
    const w = img.width * k;
    const h = img.height * k;
    ctx.drawImage(img, cx - w / 2, stageTop + (stageH - h) / 2, w, h);
  };
  drawView(imgFront, W * 0.27);
  drawView(imgBack, W * 0.73);

  const labelY = stageTop + stageH + 6;
  drawTracked(ctx, "Frente", W * 0.27, labelY, {
    size: 26,
    tracking: 0.2,
    color: MUTED,
    align: "center",
  });
  drawTracked(ctx, "Espalda", W * 0.73, labelY, {
    size: 26,
    tracking: 0.2,
    color: MUTED,
    align: "center",
  });

  /* ── ficha de detalles: tipografía ampliada + marca ──────────────── */
  const cardTop = 948;
  const cardH = H - cardTop - 56;
  const cardX = pad;
  const cardW = W - pad * 2;
  ctx.strokeStyle = HAIRLINE;
  ctx.lineWidth = 2;
  ctx.strokeRect(cardX, cardTop, cardW, cardH);

  const name = garmentDisplayName(garment);
  const colorName = colorDisplayName(color);
  const fields: [string, string][] = [
    ["Modelo", name],
    ["Color", colorName],
    ["Talla", size],
  ];
  const innerPad = 50;
  const brandW = 480;
  const detailsW = cardW - brandW - innerPad * 2;
  const colW = detailsW / fields.length;
  fields.forEach(([k, v], i) => {
    const bx = cardX + innerPad + colW * i;
    drawTracked(ctx, k, bx, cardTop + 66, {
      size: 28,
      tracking: 0.18,
      color: MUTED,
    });
    if (k === "Color") {
      const swatch = 52;
      ctx.fillStyle = color;
      ctx.fillRect(bx, cardTop + 98, swatch, swatch);
      ctx.strokeStyle = HAIRLINE;
      ctx.strokeRect(bx, cardTop + 98, swatch, swatch);
      drawTracked(ctx, v, bx + swatch + 28, cardTop + 140, {
        size: 52,
        weight: 700,
        tracking: 0.04,
      });
    } else {
      drawTracked(ctx, v, bx, cardTop + 150, {
        size: 56,
        weight: 700,
        tracking: 0.025,
      });
    }
    if (i > 0) {
      const sepX = bx - innerPad / 2;
      ctx.beginPath();
      ctx.strokeStyle = HAIRLINE;
      ctx.lineWidth = 1.5;
      ctx.moveTo(sepX - 10, cardTop + 28);
      ctx.lineTo(sepX - 10, cardTop + cardH - 28);
      ctx.stroke();
    }
  });

  // Logotipo tipográfico Flive Design en el cuarto espacio de la ficha.
  // Desplazado hacia el centro de la ficha (zona marcada por el usuario).
  const brandCenter = cardX + cardW - brandW / 2 - 230;
  ctx.font = `100px ${brandFont()}`;
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  ctx.fillText("Flive", brandCenter, cardTop + 126);
  ctx.fillText("Design", brandCenter, cardTop + 214);
  ctx.textAlign = "left";

  ctx.font = `italic 30px ${FONT_SCRIPT}`;
  ctx.fillStyle = MUTED;
  ctx.textAlign = "left";
  ctx.fillText("Custom Studio", cardX + innerPad, cardTop + cardH - 28);

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("No se pudo exportar el PNG"))),
      "image/png",
    );
  });
}
