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
 * ── Correcciones de esta revisión (verificadas contra los 4 GLB con
 *    scripts/inspect_print_space.mjs) ────────────────────────────────────
 *
 * 1. ANISOTROPIA DE MANGAS. El espacio de impresión de una manga normaliza
 *    cada eje por separado (cSpan ≠ sSpan): sin corrección, un diseño
 *    cuadrado se estira 2,1×–2,7× a lo largo de la manga. El factor de
 *    corrección es k = cSpan/sSpan (antes devolvía 1: bug de deformación).
 *
 * 2. ESPEJO DE U. La proyección u∝x es correcta para el frente y la manga
 *    derecha, pero deja ESPEJADOS los estampados en la espalda (se mira
 *    desde −z) y en la manga izquierda (u crece hacia −x). flipU() invierte
 *    u en esas superficies en TODA la cadena (editor, textura, exportación),
 *    de modo que el diseño se lee igual que en el editor 2D.
 *
 * 3. ESCALA SOBRE EL ÁREA FÍSICA. `scale` ahora es la fracción del ANCHO
 *    FÍSICO imprimible (bounds) de la superficie, no de la zona: 100% =
 *    toda la superficie imprimible. fitScale/clampToZone restringen contra
 *    los límites físicos reales (donde la malla tiene geometría), no contra
 *    la zona recomendada, que queda como guía visible.
 */

import type { DesignItem, DesignAsset, GarmentConfig, SurfaceId } from "@/types/customizer";

/** Factor de corrección de aspecto de una superficie. */
export function surfaceAspectK(g: GarmentConfig, surface: SurfaceId): number {
  if (surface === "front" || surface === "back") {
    const dx = g.projection.x1 - g.projection.x0;
    const dy = g.projection.y1 - g.projection.y0;
    return dx / dy;
  }
  // Mangas: el espacio de impresión normaliza cada eje por un tramo físico
  // DISTINTO (cSpan transversal, sSpan longitudinal). Para que un círculo
  // siga siendo un círculo sobre la tela, el alto en v se corrige por
  // k = cSpan/sSpan (unidades físicas de u por unidad física de v).
  const f = g.surfaces[surface].frame;
  if (!f) return 1;
  const cSpan = Math.max(f.cRange[1] - f.cRange[0], 1e-6);
  const sSpan = Math.max(f.sRange[1] - f.sRange[0], 1e-6);
  return cSpan / sSpan;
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

/** Límite físico imprimible de la superficie [u0, v0, u1, v1]. */
export function printBounds(g: GarmentConfig, s: SurfaceId): [number, number, number, number] {
  const b = g.surfaces[s].bounds ?? g.surfaces[s].zone;
  return [b[0], b[1], b[2], b[3]];
}

/** Ancho del área física imprimible en unidades u. */
export function boundsW(g: GarmentConfig, s: SurfaceId): number {
  const b = printBounds(g, s);
  return Math.max(b[2] - b[0], 1e-6);
}

/** Alto del área física imprimible en unidades v. */
export function boundsH(g: GarmentConfig, s: SurfaceId): number {
  const b = printBounds(g, s);
  return Math.max(b[3] - b[1], 1e-6);
}

/** Superficies cuyo eje U se espeja para que el diseño se lea bien en 3D. */
export function flipU(_g: GarmentConfig, surface: SurfaceId): boolean {
  // Espalda: se observa desde −z (pantalla-derecha = −x) y u crecía con +x.
  // Manga izquierda: u crece hacia −x y se ve espejada de frente.
  return surface === "back" || surface === "sleeveL";
}

export interface DesignSize {
  /** Ancho en unidades u del espacio de impresión. */
  wu: number;
  /** Alto en unidades v del espacio de impresión (con corrección k). */
  hv: number;
}

/** Tamaño de un diseño en unidades del espacio de impresión.
 *  `scale` = fracción del ANCHO FÍSICO imprimible de la superficie. */
export function designSize(g: GarmentConfig, s: SurfaceId, d: DesignItem, asset: DesignAsset): DesignSize {
  const wu = d.scale * boundsW(g, s);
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

/** Mantiene el bbox del diseño dentro del LÍMITE FÍSICO imprimible.
 *  Devuelve la posición corregida [x, y]. */
export function clampToZone(
  g: GarmentConfig,
  s: SurfaceId,
  d: DesignItem,
  asset: DesignAsset,
): { x: number; y: number } {
  const b = printBounds(g, s);
  const box = designAabb(g, s, d, asset);
  const margin = 0.002;
  let x = d.x;
  let y = d.y;
  if (box.x0 < b[0] - margin) x += b[0] - margin - box.x0;
  if (box.x1 > b[2] + margin) x -= box.x1 - (b[2] + margin);
  if (box.y0 < b[1] - margin) y += b[1] - margin - box.y0;
  if (box.y1 > b[3] + margin) y -= box.y1 - (b[3] + margin);
  return { x, y };
}

/** Proyecta un punto 3D (x,y) al espacio de impresión de una superficie.
 *  ÚNICA fuente de verdad: la usa geometry.ts para el atributo printUv del
 *  mesh y el editor 2D para sus coordenadas — así el 3D y el lienzo nunca
 *  pueden discrepar. Aplica el espejo U de flipU() donde corresponde. */
export function projectToPrintUv(
  g: GarmentConfig,
  surface: SurfaceId,
  px: number,
  py: number,
): [number, number] {
  if (surface === "front" || surface === "back") {
    const { x0, x1, y0, y1 } = g.projection;
    const u = (px - x0) / (x1 - x0);
    return [flipU(g, surface) ? 1 - u : u, (py - y0) / (y1 - y0)];
  }
  const f = g.surfaces[surface].frame;
  if (!f) return [0, 0];
  const relX = px - f.anchor[0];
  const relY = py - f.anchor[1];
  const s = relX * f.aHat[0] + relY * f.aHat[1];
  const c = relX * f.cHat[0] + relY * f.cHat[1];
  const cRange = f.cRange[1] - f.cRange[0];
  const sRange = f.sRange[1] - f.sRange[0];
  const u = (c - f.cRange[0]) / cRange;
  return [flipU(g, surface) ? 1 - u : u, (s - f.sRange[0]) / sRange];
}

/** Escala inicial recomendada al colocar un diseño, como fracción del
 *  ancho físico imprimible de la superficie. */
export function presetScale(surface: SurfaceId): number {
  switch (surface) {
    case "front":
      return 0.55;
    case "back":
      return 0.6;
    default:
      // mangas: visible de entrada, sin deformación (k corrige el aspecto)
      return 0.8;
  }
}

/** Escala máxima que cabe en el LÍMITE FÍSICO sin desbordarlo. */
export function fitScale(g: GarmentConfig, s: SurfaceId, d: DesignItem, asset: DesignAsset): number {
  const a = asset.height / asset.width;
  const k = surfaceAspectK(g, s);
  const widthPerScale = boundsW(g, s);
  const heightPerScale = widthPerScale * a * k;
  const boundsHeight = boundsH(g, s);
  return Math.min(1, heightPerScale > 0 ? boundsHeight / heightPerScale : 1);
}

/** Aspecto físico de una superficie (ancho/alto) para dimensionar el
 *  canvas 2D sobre el LÍMITE FÍSICO, no sobre la zona. */
export function boundsPhysicalAspect(g: GarmentConfig, s: SurfaceId): number {
  if (s === "front" || s === "back") {
    const dx = g.projection.x1 - g.projection.x0;
    const dy = g.projection.y1 - g.projection.y0;
    const bw = boundsW(g, s);
    const bh = boundsH(g, s);
    return (bw * dx) / (bh * dy);
  }
  const f = g.surfaces[s].frame;
  if (!f) return 1;
  const bw = boundsW(g, s);
  const bh = boundsH(g, s);
  const cSpan = Math.max(f.cRange[1] - f.cRange[0], 1e-6);
  const sSpan = Math.max(f.sRange[1] - f.sRange[0], 1e-6);
  return (bw * cSpan) / (bh * sSpan);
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

/** El diseño (su bbox) respeta la zona recomendada. */
export function insideZone(
  g: GarmentConfig,
  s: SurfaceId,
  d: DesignItem,
  asset: DesignAsset,
): boolean {
  const z = g.surfaces[s].zone;
  const box = designAabb(g, s, d, asset);
  const margin = 0.002;
  return box.x0 >= z[0] - margin && box.x1 <= z[2] + margin && box.y0 >= z[1] - margin && box.y1 <= z[3] + margin;
}
