"use client";

/**
 * STORE — la única fuente de verdad del personalizador.
 *
 * Editor 2D, visor 3D, panel de capas y resumen leen todos de aquí:
 * mover/escalar/rotar/eliminar en cualquier lado actualiza todo lo demás.
 * El historial de deshacer/rehacer guarda instantáneas de los diseños.
 */

import { create } from "zustand";
import type {
  DesignAsset,
  GarmentConfig,
  DesignItem,
  GarmentId,
  PlacementMode,
  ProductView,
  StudioSnapshot,
  SurfaceId,
} from "@/types/customizer";
import { garments } from "@/config/garments";
import { clampToZone, designSize, fitScale, boundsW, flipU, presetAnchor, presetScale, printBounds, zoneW } from "./uv-mapping";

/** Escala mínima de un diseño (2% del ancho físico imprimible). */
const MIN_SCALE = 0.02;

/** Aplica las restricciones FÍSICAS del área imprimible: escala que cabe
 *  dentro del límite real de la superficie + posición dentro. */
function constrain(g: GarmentConfig, d: DesignItem, asset: DesignAsset): DesignItem {
  const kept = { ...d };
  kept.scale = Math.max(MIN_SCALE, Math.min(kept.scale, fitScale(g, kept.surface, kept, asset)));
  const pos = clampToZone(g, kept.surface, kept, asset);
  kept.x = pos.x;
  kept.y = pos.y;
  return kept;
}

/**
 * Migra los datos de un diseño entre formatos de instantánea.
 *
 * Formato 1 (antiguo): `scale` relativo al ancho de la ZONA y eje U sin
 * espejo. Formato 2: `scale` relativo al ancho FÍSICO (bounds) y U con el
 * espejo corregido en espalda/manga izquierda (x se invierte y el ángulo
 * cambia de signo, porque el espacio se refleja horizontalmente).
 */
function migrateDesign(g: GarmentConfig, d: DesignItem): DesignItem {
  const oldBasis = zoneW(g, d.surface) / boundsW(g, d.surface);
  if (!flipU(g, d.surface)) return { ...d, scale: d.scale * oldBasis };
  return { ...d, scale: d.scale * oldBasis, x: 1 - d.x, rotation: -d.rotation };
}

interface HistoryEntry {
  designs: DesignItem[];
}

export interface CustomizerStore {
  garment: GarmentId;
  size: string;
  color: string;
  assets: Record<string, DesignAsset>;
  designs: DesignItem[];
  selectedId: string | null;
  activeSurface: SurfaceId;
  mode: PlacementMode;
  view: ProductView;
  viewSeq: number;
  /** Aviso transitorio para la interfaz (archivos, guardado…) */
  toast: { kind: "info" | "error"; text: string } | null;
  canUndo: boolean;
  canRedo: boolean;
  dirty: boolean;

  setGarment(id: GarmentId): void;
  setSize(size: string): void;
  setColor(color: string): void;
  setMode(mode: PlacementMode): void;
  setActiveSurface(surface: SurfaceId): void;
  requestView(view: ProductView): void;
  setToast(t: CustomizerStore["toast"]): void;

  addAsset(asset: DesignAsset): void;
  addDesign(assetId: string, surface?: SurfaceId, scale?: number): void;
  selectDesign(id: string | null): void;
  updateDesign(id: string, patch: Partial<DesignItem>): void;
  /** Sin tocar el historial: para arrastres en vivo. */
  liveUpdateDesign(id: string, patch: Partial<DesignItem>): void;
  /** Llamar al INICIO de un gesto (arrastrar/rotar/escalar) para poder deshacer. */
  beginGesture(): void;
  removeDesign(id: string): void;
  duplicateDesign(id: string): void;
  setVisibility(id: string, visible: boolean): void;
  setLocked(id: string, locked: boolean): void;
  reorder(id: string, dir: "up" | "down" | "top" | "bottom"): void;
  align(id: string, dir: "left" | "hcenter" | "right" | "top" | "vcenter" | "bottom"): void;
  centerInSurface(id: string): void;

  undo(): void;
  redo(): void;
  getSnapshot(): StudioSnapshot;
  loadSnapshot(snap: StudioSnapshot): void;
  resetStudio(): void;
}

const HISTORY_MAX = 60;

/** Formato actual de los datos de la instantánea (ver StudioSnapshot.format). */
const SNAPSHOT_FORMAT = 2;

function nextId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/** Instantánea mínima del historial. */
function snapDesigns(designs: DesignItem[]): DesignItem[] {
  return designs.map((d) => ({ ...d }));
}

let history: HistoryEntry[] = [];
let future: HistoryEntry[] = [];

function pushHistoryEntry(entry: HistoryEntry) {
  history.push(entry);
  if (history.length > HISTORY_MAX) history.shift();
  future = [];
}

export const useStudio = create<CustomizerStore>((set, get) => ({
  garment: "classic",
  size: "M",
  color: "#f6f6f4",
  assets: {},
  designs: [],
  selectedId: null,
  activeSurface: "front",
  mode: "free",
  view: "free",
  viewSeq: 0,
  toast: null,
  canUndo: false,
  canRedo: false,
  dirty: false,

  setGarment(id) {
    const prev = get();
    if (prev.garment === id) return;
    pushHistoryEntry({ designs: snapDesigns(prev.designs) });
    const next = garments[id];
    // Solo se conservan estampas de pecho y espalda. Las mangas ya no son
    // superficies de estampado; también se limpian diseños de sesiones anteriores.
    const designs = prev.designs.filter((d) => d.surface === "front" || d.surface === "back").map((d) => {
      const asset = prev.assets[d.assetId];
      if (!asset) return d;
      return constrain(next, d, asset);
    });
    const size = next.sizes.includes(prev.size) ? prev.size : next.sizes[Math.floor(next.sizes.length / 2)];
    set({ garment: id, designs, size, canUndo: true, canRedo: false, dirty: true, view: "free", viewSeq: get().viewSeq + 1 });
  },

  setSize(size) {
    set({ size, dirty: true });
  },

  setColor(color) {
    set({ color, dirty: true });
  },

  setMode(mode) {
    set({ mode });
  },

  setActiveSurface(surface) {
    if (surface !== "front" && surface !== "back") return;
    set({ activeSurface: surface });
  },

  requestView(view) {
    set({ view, viewSeq: get().viewSeq + 1 });
  },

  setToast(toast) {
    set({ toast });
  },

  addAsset(asset) {
    set({ assets: { ...get().assets, [asset.id]: asset } });
  },

  addDesign(assetId, surface, scale) {
    const prev = get();
    pushHistoryEntry({ designs: snapDesigns(prev.designs) });
    const g = garments[prev.garment];
    const surfaceId = surface ?? prev.activeSurface;
    if (surfaceId !== "front" && surfaceId !== "back") return;
    const asset = prev.assets[assetId];
    if (!asset) return;
    const anchor = presetAnchor(g, surfaceId);
    const design: DesignItem = {
      id: nextId("design"),
      assetId,
      surface: surfaceId,
      x: anchor.x,
      y: anchor.y,
      scale: scale ?? presetScale(surfaceId),
      rotation: 0,
      order: prev.designs.reduce((m, d) => Math.max(m, d.order), 0) + 1,
      visible: true,
      locked: false,
    };
    const constrained = constrain(g, design, asset);
    set({
      designs: [...prev.designs, constrained],
      selectedId: design.id,
      activeSurface: surfaceId,
      canUndo: true,
      canRedo: false,
      dirty: true,
    });
  },

  selectDesign(id) {
    const prev = get();
    const d = prev.designs.find((x) => x.id === id);
    set({ selectedId: id, activeSurface: d ? d.surface : prev.activeSurface });
  },

  updateDesign(id, patch) {
    const prev = get();
    pushHistoryEntry({ designs: snapDesigns(prev.designs) });
    const g = garments[prev.garment];
    const designs = prev.designs.map((d) => {
      if (d.id !== id) return d;
      const asset = prev.assets[d.assetId];
      if (!asset) return { ...d, ...patch };
      return constrain(g, { ...d, ...patch }, asset);
    });
    set({ designs, canUndo: true, canRedo: false, dirty: true });
  },

  liveUpdateDesign(id, patch) {
    const prev = get();
    const g = garments[prev.garment];
    const designs = prev.designs.map((d) => {
      if (d.id !== id) return d;
      const asset = prev.assets[d.assetId];
      if (!asset) return { ...d, ...patch };
      return constrain(g, { ...d, ...patch }, asset);
    });
    set({ designs, dirty: true });
  },

  beginGesture() {
    pushHistoryEntry({ designs: snapDesigns(get().designs) });
    set({ canUndo: true, canRedo: false });
  },

  removeDesign(id) {
    const prev = get();
    pushHistoryEntry({ designs: snapDesigns(prev.designs) });
    set({
      designs: prev.designs.filter((d) => d.id !== id),
      selectedId: prev.selectedId === id ? null : prev.selectedId,
      canUndo: true,
      canRedo: false,
      dirty: true,
    });
  },

  duplicateDesign(id) {
    const prev = get();
    const src = prev.designs.find((d) => d.id === id);
    if (!src) return;
    const asset = prev.assets[src.assetId];
    if (!asset) return;
    pushHistoryEntry({ designs: snapDesigns(prev.designs) });
    const g = garments[prev.garment];
    const copy: DesignItem = {
      ...src,
      id: nextId("design"),
      x: src.x + 0.03,
      y: src.y + 0.03,
      order: prev.designs.reduce((m, d) => Math.max(m, d.order), 0) + 1,
    };
    const constrained = constrain(g, copy, asset);
    set({ designs: [...prev.designs, constrained], selectedId: constrained.id, canUndo: true, canRedo: false, dirty: true });
  },

  setVisibility(id, visible) {
    const prev = get();
    pushHistoryEntry({ designs: snapDesigns(prev.designs) });
    set({
      designs: prev.designs.map((d) => (d.id === id ? { ...d, visible } : d)),
      canUndo: true,
      canRedo: false,
      dirty: true,
    });
  },

  setLocked(id, locked) {
    const prev = get();
    set({ designs: prev.designs.map((d) => (d.id === id ? { ...d, locked } : d)), dirty: true });
  },

  reorder(id, dir) {
    const prev = get();
    pushHistoryEntry({ designs: snapDesigns(prev.designs) });
    const surface = prev.designs.find((d) => d.id === id)?.surface;
    if (!surface) return;
    const sameSurface = prev.designs
      .filter((d) => d.surface === surface)
      .sort((a, b) => a.order - b.order);
    const idx = sameSurface.findIndex((d) => d.id === id);
    let swapWith = -1;
    if (dir === "up" && idx < sameSurface.length - 1) swapWith = idx + 1;
    if (dir === "down" && idx > 0) swapWith = idx - 1;
    let list = sameSurface;
    if (swapWith >= 0) {
      list = [...sameSurface];
      const tmp = list[idx].order;
      list[idx] = { ...list[idx], order: list[swapWith].order };
      list[swapWith] = { ...list[swapWith], order: tmp };
    }
    if (dir === "top") {
      const topOrder = prev.designs.reduce((m, d) => Math.max(m, d.order), 0);
      list = list.map((d) => (d.id === id ? { ...d, order: topOrder } : d));
    }
    if (dir === "bottom") {
      const minOrder = prev.designs.reduce((m, d) => Math.min(m, d.order), 1);
      list = list.map((d) => (d.id === id ? { ...d, order: minOrder } : d));
    }
    const byId = new Map(list.map((d) => [d.id, d]));
    set({
      designs: prev.designs.map((d) => byId.get(d.id) ?? d),
      canUndo: true,
      canRedo: false,
      dirty: true,
    });
  },

  align(id, dir) {
    const prev = get();
    const d = prev.designs.find((x) => x.id === id);
    const asset = d && prev.assets[d.assetId];
    if (!d || !asset) return;
    const g = garments[prev.garment];
    const b = printBounds(g, d.surface);
    const { wu, hv } = designSize(g, d.surface, d, asset);
    const patch: Partial<DesignItem> = {};
    if (dir === "left") patch.x = b[0] + wu / 2;
    if (dir === "hcenter") patch.x = (b[0] + b[2]) / 2;
    if (dir === "right") patch.x = b[2] - wu / 2;
    if (dir === "top") patch.y = b[3] - hv / 2;
    if (dir === "vcenter") patch.y = (b[1] + b[3]) / 2;
    if (dir === "bottom") patch.y = b[1] + hv / 2;
    get().updateDesign(id, patch);
  },

  centerInSurface(id) {
    const prev = get();
    const d = prev.designs.find((x) => x.id === id);
    if (!d) return;
    const g = garments[prev.garment];
    const b = printBounds(g, d.surface);
    get().updateDesign(id, { x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2, rotation: 0 });
  },

  undo() {
    const prev = get();
    if (history.length === 0) return;
    const entry = history.pop()!;
    future.push({ designs: snapDesigns(prev.designs) });
    set({
      designs: entry.designs,
      canUndo: history.length > 0,
      canRedo: true,
      dirty: true,
      selectedId: prev.selectedId && entry.designs.some((d) => d.id === prev.selectedId) ? prev.selectedId : null,
    });
  },

  redo() {
    const prev = get();
    if (future.length === 0) return;
    const entry = future.pop()!;
    history.push({ designs: snapDesigns(prev.designs) });
    set({ designs: entry.designs, canUndo: true, canRedo: future.length > 0, dirty: true });
  },

  getSnapshot() {
    const s = get();
    const printableDesigns = s.designs.filter((d) => d.surface === "front" || d.surface === "back");
    const usedAssets = new Set(printableDesigns.map((d) => d.assetId));
    return {
      garment: s.garment,
      size: s.size,
      color: s.color,
      designs: snapDesigns(printableDesigns),
      assets: Object.values(s.assets).filter((a) => usedAssets.has(a.id)),
      mode: s.mode,
      savedAt: Date.now(),
      format: SNAPSHOT_FORMAT,
    };
  },

  loadSnapshot(snap) {
    const prev = get();
    pushHistoryEntry({ designs: snapDesigns(prev.designs) });
    const g = garments[snap.garment] ?? garments.classic;
    const assets: Record<string, DesignAsset> = {};
    for (const a of snap.assets ?? []) assets[a.id] = a;
    // Los datos antiguos (sin `format`) traen la escala relativa a la zona y
    // el eje U sin espejo: se migran al formato actual antes de restringir.
    const legacy = snap.format !== SNAPSHOT_FORMAT;
    const designs = (snap.designs ?? []).filter((d) => d.surface === "front" || d.surface === "back").map((d) => {
      const migrated = legacy ? migrateDesign(g, d) : d;
      const asset = assets[d.assetId];
      if (!asset) return migrated;
      return constrain(g, migrated, asset);
    });
    const size = g.sizes.includes(snap.size) ? snap.size : g.sizes[Math.floor(g.sizes.length / 2)];
    set({
      garment: g.id,
      size,
      color: snap.color,
      assets,
      designs,
      selectedId: null,
      mode: snap.mode ?? "free",
      activeSurface: "front",
      canUndo: true,
      canRedo: false,
      dirty: true,
      view: "free",
      viewSeq: get().viewSeq + 1,
    });
  },

  resetStudio() {
    const prev = get();
    pushHistoryEntry({ designs: snapDesigns(prev.designs) });
    history = [];
    future = [];
    set({
      garment: "classic",
      size: "M",
      color: "#f6f6f4",
      assets: {},
      designs: [],
      selectedId: null,
      activeSurface: "front",
      mode: "free",
      canUndo: false,
      canRedo: false,
      dirty: false,
      view: "free",
      viewSeq: get().viewSeq + 1,
    });
  },
}));

/** Diseños de una superficie, en orden de capas. */
export function designsFor(designs: DesignItem[], surface: SurfaceId): DesignItem[] {
  return designs.filter((d) => d.surface === surface).sort((a, b) => a.order - b.order);
}
