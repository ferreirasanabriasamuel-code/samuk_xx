"use client";

/**
 * ALMACENAMIENTO — guardado y recuperación de personalidades.
 *
 * IndexedDB guarda los diseños con nombre y un borrador automático.
 * Las imágenes viven como dataURL dentro de cada instantánea (los archivos
 * originales del cliente nunca se modifican). La estructura queda lista
 * para conectar a una cuenta de usuario o al carrito cuando existan.
 */

import type { SavedDesign, StudioSnapshot } from "@/types/customizer";

const DB_NAME = "ferreira-custom-studio";
const DB_VERSION = 1;
const STORE = "designs";
const DRAFT_KEY = "__draft__";

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

async function withStore<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDB();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Guarda el borrador automático (sin nombres; se pisa cada vez). */
export async function saveDraft(snapshot: StudioSnapshot): Promise<void> {
  const record: SavedDesign = { id: DRAFT_KEY, name: "__draft__", snapshot };
  await withStore("readwrite", (s) => s.put(record));
}

export async function loadDraft(): Promise<StudioSnapshot | null> {
  try {
    const rec = await withStore<SavedDesign | undefined>("readonly", (s) => s.get(DRAFT_KEY));
    return rec?.snapshot ?? null;
  } catch {
    return null;
  }
}

export async function clearDraft(): Promise<void> {
  await withStore("readwrite", (s) => s.delete(DRAFT_KEY));
}

/** Guarda la personalización con nombre. */
export async function saveNamed(name: string, snapshot: StudioSnapshot): Promise<SavedDesign> {
  const existing = await listSaved();
  const prev = existing.find((d) => d.name === name);
  const record: SavedDesign = {
    id: prev?.id ?? `save_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    name,
    snapshot,
  };
  await withStore("readwrite", (s) => s.put(record));
  return record;
}

export async function listSaved(): Promise<SavedDesign[]> {
  try {
    const all = await withStore<SavedDesign[]>("readonly", (s) => s.getAll());
    return all.filter((d) => d.id !== DRAFT_KEY).sort((a, b) => b.snapshot.savedAt - a.snapshot.savedAt);
  } catch {
    return [];
  }
}

export async function loadSaved(id: string): Promise<SavedDesign | undefined> {
  return withStore<SavedDesign | undefined>("readonly", (s) => s.get(id));
}

export async function deleteSaved(id: string): Promise<void> {
  await withStore("readwrite", (s) => s.delete(id));
}
