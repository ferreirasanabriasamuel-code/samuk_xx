"use client";

/**
 * EXPORTACIÓN — archivos de producción por superficie.
 *
 * Genera un PNG transparente por superficie con los diseños compuestos a
 * RESOLUCIÓN COMPLETA (no capturas del visor 3D): el ancho en píxeles sale
 * del tamaño físico de la zona y del DPI configurables en
 * src/config/garments (valores provisionales hasta que producción fije los
 * reales). El manifiesto JSON acompaña los archivos con la configuración
 * exacta de la personalización, listo para el flujo de pedido.
 */

import type { GarmentConfig, SurfaceId } from "@/types/customizer";
import { exportConfig, surfaceLabels } from "@/config/garments";
import { drawSurface } from "./texture-composer";
import { designsFor } from "./store";
import type { CustomizerStore } from "./store";

export interface ExportedFile {
  name: string;
  blob: Blob;
  /** Metadatos para el resumen de la interfaz. */
  surface: SurfaceId;
  width: number;
  height: number;
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No se pudo exportar el PNG"))), "image/png");
  });
}

/** Compone y exporta los PNG de producción de las superficies con diseños. */
export async function exportProductionFiles(params: {
  garment: GarmentConfig;
  designs: CustomizerStore["designs"];
  assets: CustomizerStore["assets"];
  images: Map<string, HTMLImageElement | ImageBitmap>;
  size: string;
  color: string;
}): Promise<ExportedFile[]> {
  const { garment, designs, assets, images, size, color } = params;
  const out: ExportedFile[] = [];
  const surfaces: SurfaceId[] = ["front", "back"];

  for (const surface of surfaces) {
    const list = designsFor(designs, surface).filter((d) => d.visible);
    if (list.length === 0) continue;
    const phys = exportConfig.physicalSizes[garment.id][surface];
    const dpi = exportConfig.dpi;
    const zone = garment.surfaces[surface].zone;
    const bounds = garment.surfaces[surface].bounds ?? zone;
    const zoneWu = zone[2] - zone[0];
    // px del ANCHO de la zona según el tamaño físico (redondeado a píxel)
    const zonePxW = Math.max(64, Math.round((phys.w * dpi) / 2.54));
    // el espacio de impresión completo es proporcional: 1 unidad u = zonePxW/zoneWu
    const canvasSize = Math.round(zonePxW / zoneWu);
    // el área exportada es el LÍMITE FÍSICO imprimible (bounds): los diseños
    // pueden exceder la zona recomendada y no deben recortarse
    const boundsPxW = Math.round(canvasSize * (bounds[2] - bounds[0]));
    const boundsPxH = Math.round(canvasSize * (bounds[3] - bounds[1]));

    const canvas = document.createElement("canvas");
    canvas.width = boundsPxW;
    canvas.height = boundsPxH;
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;
    // recorte del canvas completo: área física, a resolución de producción
    const full = document.createElement("canvas");
    full.width = canvasSize;
    full.height = canvasSize;
    const fctx = full.getContext("2d");
    if (!fctx) continue;
    drawSurface(fctx, garment, surface, designs, assets, images, { canvasSize });
    ctx.drawImage(
      full,
      bounds[0] * canvasSize,
      (1 - bounds[3]) * canvasSize,
      boundsPxW,
      boundsPxH,
      0,
      0,
      boundsPxW,
      boundsPxH,
    );

    const blob = await canvasToBlob(canvas);
    const label = surfaceLabels[surface].toLowerCase().replace(/\s+/g, "-");
    out.push({
      name: `flive-${garment.id}-${label}-${size.toLowerCase()}.png`,
      blob,
      surface,
      width: boundsPxW,
      height: boundsPxH,
    });
  }

  // manifiesto de la personalización (para el flujo de pedido / carrito)
  const manifest = {
    marca: "FLIVE CUSTOM STUDIO",
    prenda: garment.name,
    talle: size,
    colorTela: color,
    fecha: new Date().toISOString(),
    dpi: exportConfig.dpi,
    medidasFisicasProvisionales: exportConfig.physicalSizes[garment.id],
    disenos: designs.filter((d) => d.surface === "front" || d.surface === "back").map((d) => {
      const a = assets[d.assetId];
      return {
        id: d.id,
        archivo: a?.name ?? "?",
        superficie: surfaceLabels[d.surface],
        pxOriginales: a ? `${a.width}x${a.height}` : "?",
        centroUv: [Number(d.x.toFixed(4)), Number(d.y.toFixed(4))],
        escalaArea: Number(d.scale.toFixed(4)),
        rotacionGrados: Number(d.rotation.toFixed(2)),
        capa: d.order,
        visible: d.visible,
      };
    }),
  };
  const mblob = new Blob([JSON.stringify(manifest, null, 2)], { type: "application/json" });
  out.push({
    name: `flive-${garment.id}-manifiesto-${size.toLowerCase()}.json`,
    blob: mblob,
    surface: "front",
    width: 0,
    height: 0,
  });
  return out;
}

/** Descarga una lista de archivos exportados. */
export function downloadFiles(files: ExportedFile[]): void {
  for (const f of files) {
    const url = URL.createObjectURL(f.blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = f.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
}
