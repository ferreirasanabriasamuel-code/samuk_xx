import type { GarmentConfig, GarmentId, SurfaceId } from "@/types/customizer";
import { classic } from "./classic";
import { oversized } from "./oversized";
import { polo } from "./polo";
import { kids } from "./kids";

export { classic, oversized, polo, kids };

/** Registro de prendas del estudio. Añadir una prenda nueva = añadir su
 *  config aquí; el personalizador la toma solo. */
export const garments: Record<GarmentId, GarmentConfig> = { classic, oversized, polo, kids };

export const garmentList = [classic, oversized, polo, kids];

/** Etiquetas visibles de las superficies. */
export const surfaceLabels: Record<SurfaceId, string> = {
  front: "Pecho",
  back: "Espalda",
  sleeveL: "Manga izquierda",
  sleeveR: "Manga derecha",
};

export const surfaceShort: Record<SurfaceId, string> = {
  front: "Pecho",
  back: "Espalda",
  sleeveL: "Manga izq.",
  sleeveR: "Manga der.",
};

/** Orden de dibujado/exposición de las superficies en la interfaz. */
export const surfaceOrder: SurfaceId[] = ["front", "back", "sleeveL", "sleeveR"];

/** Paleta de tela inicial (ampliable desde aquí). */
export const fabricPalette: { name: string; hex: string }[] = [
  { name: "Blanco", hex: "#f6f6f4" },
  { name: "Negro", hex: "#1a1a1a" },
  { name: "Gris", hex: "#8f8f8f" },
  { name: "Rojo", hex: "#c8102e" },
  { name: "Azul", hex: "#1d3f8f" },
  { name: "Celeste", hex: "#9ec5e8" },
  { name: "Verde", hex: "#2e7d4f" },
  { name: "Beige", hex: "#d8c9b0" },
  { name: "Marrón", hex: "#6b4a2f" },
  { name: "Rosa", hex: "#e8a0b8" },
  { name: "Amarillo", hex: "#e8c520" },
  { name: "Violeta", hex: "#7a5cc4" },
];

/**
 * GUÍA DE TALLES — VALORES PROVISIONALES.
 *
 * No existen todavía medidas de producción de FERREIRA para cada talle,
 * así que la guía publica rangos de referencia del corte clásico/oversize
 * MARCADOS COMO PROVISIONALES. Cuando producción entregue la tabla real,
 * se reemplaza aquí (únicos valores a editar).
 *
 * Sistema de tallas de FERREIRA: P · M · L · XL · XXL · XXXL (sin XS ni S).
 * La disponibilidad puede variar por modelo: cada config declara sus
 * tallas en `sizes` y esta tabla la detalla.
 *
 * KIDS usa TALLES EXCLUSIVOS infantiles 6 · 8 · 10 · 12 · 14 · 16, sin
 * equivalencias de edad ni medidas inventadas (pendiente de producción).
 */
export const sizeGuide: Record<GarmentId, { size: string; chest: string; length: string; sleeve: string; shoulder: string }[]> = {
  classic: [
    { size: "P", chest: "44–46", length: "63–65", sleeve: "18–19", shoulder: "40–42" },
    { size: "M", chest: "47–49", length: "66–68", sleeve: "19–20", shoulder: "42–44" },
    { size: "L", chest: "50–52", length: "69–71", sleeve: "20–21", shoulder: "44–46" },
    { size: "XL", chest: "53–55", length: "72–74", sleeve: "21–22", shoulder: "46–48" },
    { size: "XXL", chest: "56–58", length: "75–77", sleeve: "22–23", shoulder: "48–50" },
    { size: "XXXL", chest: "59–62", length: "78–80", sleeve: "23–24", shoulder: "50–52" },
  ],
  oversized: [
    { size: "P", chest: "50–52", length: "66–68", sleeve: "22–23", shoulder: "46–48" },
    { size: "M", chest: "53–55", length: "69–71", sleeve: "23–24", shoulder: "48–50" },
    { size: "L", chest: "56–58", length: "72–74", sleeve: "24–25", shoulder: "50–52" },
    { size: "XL", chest: "59–61", length: "75–77", sleeve: "25–26", shoulder: "52–54" },
    { size: "XXL", chest: "62–65", length: "78–81", sleeve: "26–27", shoulder: "54–56" },
    { size: "XXXL", chest: "66–69", length: "82–85", sleeve: "27–28", shoulder: "56–58" },
  ],
  polo: [
    { size: "P", chest: "44–46", length: "63–65", sleeve: "18–19", shoulder: "40–42" },
    { size: "M", chest: "47–49", length: "66–68", sleeve: "19–20", shoulder: "42–44" },
    { size: "L", chest: "50–52", length: "69–71", sleeve: "20–21", shoulder: "44–46" },
    { size: "XL", chest: "53–55", length: "72–74", sleeve: "21–22", shoulder: "46–48" },
    { size: "XXL", chest: "56–58", length: "75–77", sleeve: "22–23", shoulder: "48–50" },
    { size: "XXXL", chest: "59–62", length: "78–80", sleeve: "23–24", shoulder: "50–52" },
  ],
  kids: [
    { size: "6", chest: "", length: "", sleeve: "", shoulder: "" },
    { size: "8", chest: "", length: "", sleeve: "", shoulder: "" },
    { size: "10", chest: "", length: "", sleeve: "", shoulder: "" },
    { size: "12", chest: "", length: "", sleeve: "", shoulder: "" },
    { size: "14", chest: "", length: "", sleeve: "", shoulder: "" },
    { size: "16", chest: "", length: "", sleeve: "", shoulder: "" },
  ],
};

/**
 * EXPORTACIÓN DE PRODUCCIÓN — configuración provisional.
 *
 * Las medidas físicas de las zonas y el DPI son PARÁMETROS AJUSTABLES:
 * FERREIRA debe reemplazarlos por las capacidades reales de su método de
 * estampado (DTF). No son límites inventados de producción: son los
 * valores por defecto del generador de archivos.
 */
export const exportConfig = {
  /** DPI por defecto de los archivos de producción. */
  dpi: 300,
  /** Medidas físicas PROVISIONALES de cada zona en cm (ancho × alto). */
  physicalSizes: {
    classic: {
      front: { w: 26, h: 20 },
      back: { w: 30, h: 36 },
      sleeveL: { w: 9, h: 7 },
      sleeveR: { w: 9, h: 7 },
    },
    oversized: {
      front: { w: 28, h: 22 },
      back: { w: 32, h: 38 },
      sleeveL: { w: 10, h: 6 },
      sleeveR: { w: 10, h: 6 },
    },
    polo: {
      front: { w: 24, h: 20 },
      back: { w: 28, h: 34 },
      sleeveL: { w: 8, h: 6 },
      sleeveR: { w: 8, h: 6 },
    },
    kids: {
      front: { w: 18, h: 14 },
      back: { w: 20, h: 24 },
      sleeveL: { w: 6, h: 5 },
      sleeveR: { w: 6, h: 5 },
    },
  } as Record<GarmentId, Record<SurfaceId, { w: number; h: number }>>,
};

/** Ruta pública de un modelo GLB (respetando basePath de GitHub Pages). */
const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export function modelPath(g: GarmentConfig): string {
  return `${base}/${g.model}`;
}
