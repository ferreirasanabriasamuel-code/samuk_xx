"use client";

/**
 * COMPOSITOR DE TEXTURAS DE IMPRESIÓN.
 *
 * Cada superficie imprimible tiene un canvas cuadrado que representa su
 * espacio de impresión completo [0,1]². Los estampados visibles se dibujan
 * ahí ordenados por capas; el canvas alimenta la textura que el shader del
 * material muestrea (atributo printUv) SOBRE la tela original:
 *  · el diseño NO se tiñe al cambiar el color de la tela,
 *  · la tela conserva sus mapas y sombras originales,
 *  · el archivo de producción se compone a resolución completa con la
 *    misma función de dibujo (ver export.ts).
 */

import * as THREE from "three";
import type { DesignAsset, DesignItem, GarmentConfig, SurfaceId } from "@/types/customizer";
import { designsFor } from "./store";
import { surfaceAspectK, boundsW } from "./uv-mapping";

const SURFACE_SIZE: Record<SurfaceId, number> = {
  front: 2048,
  back: 2048,
  sleeveL: 1024,
  sleeveR: 1024,
};

export interface DrawOptions {
  /** Ancho del canvas en px para el espacio de impresión completo. */
  canvasSize: number;
}

/**
 * Dibuja los diseños de una superficie sobre un ctx ya configurado.
 * `canvasSize` = píxeles de ancho del espacio de impresión COMPLETO [0,1]².
 * p(0,0) del print-space es el pixel (0, canvasSize); v crece hacia arriba.
 */
export function drawSurface(
  ctx: CanvasRenderingContext2D,
  g: GarmentConfig,
  surface: SurfaceId,
  designs: DesignItem[],
  assets: Record<string, DesignAsset>,
  images: Map<string, HTMLImageElement | ImageBitmap>,
  opts: DrawOptions,
): void {
  const { canvasSize } = opts;
  const k = surfaceAspectK(g, surface);
  const bw = boundsW(g, surface);
  ctx.clearRect(0, 0, canvasSize, canvasSize);
  const list = designsFor(designs, surface).filter((d) => d.visible);
  for (const d of list) {
    const asset = assets[d.assetId];
    const img = images.get(d.assetId);
    if (!asset || !img) continue;
    const cx = d.x * canvasSize;
    const cy = (1 - d.y) * canvasSize;
    // scale = fracción del ANCHO FÍSICO imprimible (no de la zona)
    const w = d.scale * bw * canvasSize;
    const h = w * (asset.height / asset.width) * k;
    if (w < 0.5 || h < 0.5) continue;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((-d.rotation * Math.PI) / 180);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
}

/** Gestiona los canvas y texturas de impresión por superficie. */
export class SurfaceComposer {
  private canvases: Partial<Record<SurfaceId, HTMLCanvasElement>> = {};
  private textures: Partial<Record<SurfaceId, THREE.CanvasTexture>> = {};
  private images = new Map<string, HTMLImageElement | ImageBitmap>();
  private pending = new Map<string, Promise<void>>();

  /** Textura WebGL de una superficie (creada bajo demanda). */
  texture(surface: SurfaceId): THREE.CanvasTexture {
    let tex = this.textures[surface];
    if (!tex) {
      const canvas = this.canvas(surface);
      tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.generateMipmaps = true;
      tex.anisotropy = 8;
      tex.flipY = true; // canvas v hacia abajo ↔ textura estándar
      this.textures[surface] = tex;
    }
    return tex;
  }

  canvas(surface: SurfaceId): HTMLCanvasElement {
    let c = this.canvases[surface];
    if (!c) {
      c = document.createElement("canvas");
      c.width = SURFACE_SIZE[surface];
      c.height = SURFACE_SIZE[surface];
      this.canvases[surface] = c;
    }
    return c;
  }

  image(assetId: string): HTMLImageElement | ImageBitmap | undefined {
    return this.images.get(assetId);
  }

  /** Carga (y cachea) la imagen de un asset antes de componer. */
  ensureAsset(asset: DesignAsset): Promise<void> {
    if (this.images.has(asset.id)) return Promise.resolve();
    let p = this.pending.get(asset.id);
    if (!p) {
      p = new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = () => {
          this.images.set(asset.id, img);
          resolve();
        };
        img.onerror = () => resolve(); // corrupto: no dibuja
        img.src = asset.dataUrl;
      });
      this.pending.set(asset.id, p);
    }
    return p;
  }

  async ensureAssets(assets: DesignAsset[]): Promise<void> {
    await Promise.all(assets.map((a) => this.ensureAsset(a)));
  }

  /** Recompone una superficie y marca su textura como sucia. */
  composeSurface(
    g: GarmentConfig,
    surface: SurfaceId,
    designs: DesignItem[],
    assets: Record<string, DesignAsset>,
  ): void {
    const canvas = this.canvas(surface);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawSurface(ctx, g, surface, designs, assets, this.images, { canvasSize: canvas.width });
    const tex = this.textures[surface];
    if (tex) tex.needsUpdate = true;
  }

  composeAll(
    g: GarmentConfig,
    designs: DesignItem[],
    assets: Record<string, DesignAsset>,
  ): void {
    const surfaces: SurfaceId[] = ["front", "back", "sleeveL", "sleeveR"];
    for (const s of surfaces) this.composeSurface(g, s, designs, assets);
  }

  /** Libera las texturas GL (los canvas se recrean bajo demanda). */
  disposeTextures(): void {
    for (const t of Object.values(this.textures)) t?.dispose();
    this.textures = {};
  }
}

/** Instancia única de la sesión: la comparten visor 3D, editor y capas. */
let singleton: SurfaceComposer | null = null;
export function getComposer(): SurfaceComposer {
  if (!singleton) singleton = new SurfaceComposer();
  return singleton;
}
