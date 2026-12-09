/**
 * UV-MAPPING — correspondencia editor 2D ⇄ espacio de impresión ⇄ 3D.
 *
 * Cada superficie tiene un ESPACIO DE IMPRESIÓN propio [0,1]²:
 *  · frente/espalda: proyección plana frontal del modelo (u∝x, v∝y).
 *  · mangas: marco propio (eje de la manga desde el dobladillo al hombro,
 *    u = coordenada transversal hacia afuera, v = hacia el hombro).
 *
 * Los estampados viven en ese espacio; el compositor los dibuja en un canvas
 * cuadrado que el shader muestrea por vértice (atributo printUv), así el
 * diseño queda ADHERIDO a la geometría real de la tela: sigue pliegues,
 * costuras y volumen, y nunca flota delante del modelo.
 *
 * Anisotropía: la proyección frontal no es cuadrada (Δx ≠ Δy), así que la
 * altura de los diseños se corrige con k = Δx/Δy para que un círculo sea un
 * círculo sobre la tela. Las mangas no necesitan corrección (su marco es
 * isométrico en unidades del modelo).
 */

import type { DesignItem, DesignAsset, GarmentConfig, SurfaceId } from "@/types/customizer";

export const FULL_PRINT_SIZE = 1024;

/** Factor de corrección de aspecto de una superficie. */
export function surfaceAspectK(g: GarmentConfig, surface: SurfaceId): number {
  if (surface === "front" || surface === "back") {
    const dx = g.projection.x1 - g.projection.x0;
    const dy = g.projection.y1 - g.projection.y0;
    return dx / dy;
  }
  return 1;
}

/** Ancho de la zona en unidades u. */
export function zoneW(g: GarmentConfig, s: SurfaceId): number {
  const z = g.surfaces[s].zone;
  return z[2] - z[0];
}

/** Alto de la zona en unidades v (ya corregido anisotrópicamente). */
export function zoneH(g: GarmentConfig, s: SurfaceId): number {
  const z = g.surfaces[s].zone;
  return z[3] - z[1];
}

export interface DesignSize {
  /** Ancho en unidades u del espacio de impresión. */
  wu: number;
  /** Alto en unidades v del espacio de impresión (con corrección k). */
  hv: number;
}

/** Tamaño de un diseño en unidades del espacio de impresión. */
export function designSize(g: GarmentConfig, s: SurfaceId, d: DesignItem, asset: DesignAsset): DesignSize {
  const wu = d.scale * zoneW(g, s);
  const k = surfaceAspectK(g, s);
  const hv = wu * (asset.height / asset.width) * k;
  return { wu, hv };
}

/** Esquinas del diseño (centro ± mitad, rotadas alrededor del centro). */
export function designCorners(
  g: GarmentConfig,
  s: SurfaceId,
  d: DesignItem,
  asset: DesignAsset,
): [number, number][] {
  const { wu, hv } = designSize(g, s, d, asset);
  const rad = (d.rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const hw = wu / 2;
  const hh = hv / 2;
  const corners: [number, number][] = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ];
  return corners.map(([x, y]) => [d.x + x * cos - y * sin, d.y + x * sin + y * cos]);
}

/** Bbox alineado a ejes de un diseño (tras rotación). */
export function designAabb(
  g: GarmentConfig,
  s: SurfaceId,
  d: DesignItem,
  asset: DesignAsset,
): { x0: number; y0: number; x1: number; y1: number } {
  const c = designCorners(g, s, d, asset);
  const xs = c.map((p) => p[0]);
  const ys = c.map((p) => p[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

/** Mantiene el bbox del diseño dentro de la zona de impresión.
 *  Devuelve la posición corregida [x, y]. */
export function clampToZone(
  g: GarmentConfig,
  s: SurfaceId,
  d: DesignItem,
  asset: DesignAsset,
): { x: number; y: number } {
  const z = g.surfaces[s].zone;
  const box = designAabb(g, s, d, asset);
  const margin = 0.002;
  let x = d.x;
  let y = d.y;
  if (box.x0 < z[0] - margin) x += z[0] - margin - box.x0;
  if (box.x1 > z[2] + margin) x -= box.x1 - (z[2] + margin);
  if (box.y0 < z[1] - margin) y += z[1] - margin - box.y0;
  if (box.y1 > z[3] + margin) y -= box.y1 - (z[3] + margin);
  return { x, y };
}

/** Proyecta un punto 3D (x,y) al espacio de impresión de una superficie.
 *  Es la MISMA fórmula que aplica el constructor de geometría por vértice. */
export function projectToPrintUv(
  g: GarmentConfig,
  surface: SurfaceId,
  px: number,
  py: number,
): [number, number] {
  if (surface === "front" || surface === "back") {
    const { x0, x1, y0, y1 } = g.projection;
    return [(px - x0) / (x1 - x0), (py - y0) / (y1 - y0)];
  }
  const f = g.surfaces[surface].frame;
  if (!f) return [0, 0];
  const relX = px - f.anchor[0];
  const relY = py - f.anchor[1];
  const s = relX * f.aHat[0] + relY * f.aHat[1];
  const c = relX * f.cHat[0] + relY * f.cHat[1];
  const cRange = f.cRange[1] - f.cRange[0];
  const sRange = f.sRange[1] - f.sRange[0];
  return [(c - f.cRange[0]) / cRange, (s - f.sRange[0]) / sRange];
}

/** Escala inicial recomendada al colocar un diseño (modo predeterminado). */
export function presetScale(surface: SurfaceId): number {
  switch (surface) {
    case "front":
      return 0.58;
    case "back":
      return 0.7;
    default:
      return 0.85;
  }
}

/** Escala máxima que cabe en la zona sin desbordarla verticalmente. */
export function fitScale(g: GarmentConfig, s: SurfaceId, d: DesignItem, asset: DesignAsset): number {
  const a = asset.height / asset.width;
  const k = surfaceAspectK(g, s);
  const widthPerScale = zoneW(g, s);
  const heightPerScale = widthPerScale * a * k;
  const zoneHeight = zoneH(g, s);
  return Math.min(1, heightPerScale > 0 ? zoneHeight / heightPerScale : 1);
}

/** Aspecto físico de la zona (ancho/alto) para dimensionar el canvas 2D. */
export function zonePhysicalAspect(g: GarmentConfig, s: SurfaceId): number {
  if (s === "front" || s === "back") {
    const dx = g.projection.x1 - g.projection.x0;
    const dy = g.projection.y1 - g.projection.y0;
    const zw = zoneW(g, s);
    const zh = zoneH(g, s);
    return (zw * dx) / (zh * dy);
  }
  const f = g.surfaces[s].frame;
  if (!f) return 1;
  const zw = zoneW(g, s);
  const zh = zoneH(g, s);
  const cSpan = Math.max(f.cRange[1] - f.cRange[0], 1e-6);
  const sSpan = Math.max(f.sRange[1] - f.sRange[0], 1e-6);
  return (zw * cSpan) / (zh * sSpan);
}

/** Punto de anclaje recomendado de una superficie (centro del área útil). */
export function presetAnchor(g: GarmentConfig, surface: SurfaceId): { x: number; y: number } {
  const z = g.surfaces[surface].zone;
  // Pecho: algo por encima del centro (típico de estampado delantero).
  if (surface === "front") {
    return { x: (z[0] + z[2]) / 2, y: z[1] + (z[3] - z[1]) * 0.45 };
  }
  return { x: (z[0] + z[2]) / 2, y: (z[1] + z[3]) / 2 };
}
