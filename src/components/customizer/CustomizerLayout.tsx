"use client";

/**
 * LAYOUT DEL ESTUDIO — FERREIRA CUSTOM STUDIO.
 *
 * Acceso directo: /personalizador abre el editor completo (sin pantalla
 * intermedia). Composición de escritorio: herramientas a la izquierda,
 * la camiseta al centro (protagonista visual), editor 2D + capas +
 * resumen a la derecha. En móvil: visor arriba y pestañas inferiores
 * (Prenda · Estampar · Editor · Guardar) con panel plegable.
 *
 * Navegación por pestañas: cambiar de herramienta solo cambia el panel
 * visible — el estado (diseños, modelo, color, talle, historial) vive en
 * el store y NUNCA se reinicia al navegar. El panel se cierra con su
 * botón «Cerrar», pulsando de nuevo la pestaña activa o con Escape.
 *
 * Aquí vive la SINCRONIZACIÓN 2D/3D: el layout se suscribe al store único
 * y re-compone las texturas de impresión con cada cambio (mover, escalar,
 * rotar, capa, visibilidad) — el visor 3D siempre muestra lo mismo que el
 * editor 2D. También el borrador automático (IndexedDB).
 */

import { useEffect, useRef, useState } from "react";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Logo } from "@/components/ui/Logo";
import { site } from "@/config/site";
import { useStudio } from "@/lib/customizer/store";
import { getComposer } from "@/lib/customizer/texture-composer";
import { loadDraft, saveDraft } from "@/lib/customizer/storage";
import { garments } from "@/config/garments";
import { onModelLoading, Viewer3D } from "./Viewer3D";
import { Editor2D } from "./Editor2D";
import { DesignToolbar, LayerPanel } from "./DesignToolbar";
import { UploadDesign } from "./UploadDesign";
import { ProductSelector } from "./ProductSelector";
import { CustomizationSummary } from "./CustomizationSummary";
import { StudioToast } from "./ui";
import type { ProductView } from "@/types/customizer";

const VIEW_CHIPS: { id: ProductView; label: string }[] = [
  { id: "free", label: "Libre" },
  { id: "front", label: "Frente" },
  { id: "neck", label: "Cuello" },
  { id: "back", label: "Espalda" },
];

type MobileTab = "prenda" | "estampar" | "editor" | "guardar";

const MOBILE_TABS: [MobileTab, string][] = [
  ["prenda", "Prenda"],
  ["estampar", "Estampar"],
  ["editor", "Editor"],
  ["guardar", "Guardar"],
];

export default function CustomizerLayout(): React.JSX.Element {
  const garment = useStudio((s) => s.garment);
  const designs = useStudio((s) => s.designs);
  const assets = useStudio((s) => s.assets);
  const view = useStudio((s) => s.view);
  const requestView = useStudio((s) => s.requestView);
  const activeSurface = useStudio((s) => s.activeSurface);
  const toast = useStudio((s) => s.toast);
  const [loading, setLoading] = useState(true);
  const [mobileTab, setMobileTab] = useState<MobileTab | null>(null);
  const draftTimer = useRef<number | null>(null);
  const restored = useRef(false);

  /* ── sincronización de composición (store → texturas) ─────────────── */

  useEffect(() => {
    const composer = getComposer();
    const used = new Set(designs.map((d) => d.assetId));
    const list = Object.values(assets).filter((a) => used.has(a.id));
    let cancelled = false;
    composer.ensureAssets(list).then(() => {
      if (!cancelled) composer.composeAll(garments[garment], designs, assets);
    });
    composer.composeAll(garments[garment], designs, assets);
    return () => {
      cancelled = true;
    };
  }, [garment, designs, assets]);

  /* ── borrador automático ──────────────────────────────────────────── */

  useEffect(() => {
    if (!restored.current) return; // no guardar antes de intentar recuperar
    if (draftTimer.current) window.clearTimeout(draftTimer.current);
    draftTimer.current = window.setTimeout(() => {
      void saveDraft(useStudio.getState().getSnapshot());
    }, 1200);
    const onHide = () => {
      if (document.visibilityState === "hidden") {
        void saveDraft(useStudio.getState().getSnapshot());
      }
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [designs, garment]);

  useEffect(() => {
    // Recuperar borrador UNA vez al montar: el trabajo anterior aparece
    // directamente en el editor (acceso directo, sin pantalla intermedia).
    void loadDraft().then((snap) => {
      restored.current = true;
      if (!snap || snap.designs.length === 0) return;
      useStudio.getState().loadSnapshot(snap);
      useStudio.getState().setToast({ kind: "info", text: "Borrador anterior recuperado." });
      void saveDraft(snap);
    });
    return () => {
      if (draftTimer.current) window.clearTimeout(draftTimer.current);
    };
  }, []);

  /* ── carga del modelo ──────────────────────────────────────────────── */

  useEffect(() => onModelLoading(setLoading), []);

  /* ── atajos de teclado globales ────────────────────────────────────── */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Escape cierra el panel móvil abierto
      if (e.key === "Escape" && mobileTab) {
        setMobileTab(null);
        return;
      }
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) useStudio.getState().redo();
        else useStudio.getState().undo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileTab]);

  /* ── avisos que se apagan solos ────────────────────────────────────── */

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => useStudio.getState().setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  const coverage = garments[garment].zoneCoverage[activeSurface];

  return (
    <>
      <Header
        nav={[
          { label: "Tienda", href: "/" },
          { label: "Catálogo", href: "/#catalogo" },
          { label: "Personalizador", href: "/personalizador/" },
          { label: "Contacto", href: "/#contacto" },
        ]}
      />

      <main id="contenido" className="wrap flex-1 pb-24 lg:pb-10">
        {/* Título del apartado — identidad de la tienda */}
        <header className="border-b border-hairline py-6 lg:py-8">
          <p className="u-script text-[clamp(1.6rem,3vw,2.25rem)] leading-[1.1] text-muted">
            Custom Studio
          </p>
          <h1 className="u-strong u-strong-title mt-2 flex items-center gap-3">
            <Logo className="h-[22px] w-auto" aria-hidden="true" />
            <span>Diseñá tu <span className="u-brand">Flive</span></span>
          </h1>
          <p className="u-body mt-2 max-w-xl text-muted">
            Elegí modelo, talle y color, subí tus PNG y colocálos sobre la
            prenda. Lo que ves en el editor es lo que se estampa.
          </p>
        </header>

        {/* VISOR — único, con altura responsiva */}
        <div className="customizer-stage relative mt-6 h-[44vh] min-h-[300px] border border-hairline bg-packshot lg:h-[520px]">
          <div className="absolute inset-0 overflow-hidden">
            <Viewer3D />
          </div>
          {loading ? (
            <div className="absolute inset-0 grid place-items-center bg-canvas/70">
              <p className="u-label animate-pulse">Cargando el modelo…</p>
            </div>
          ) : null}
          <p className="u-micro absolute left-4 top-4 border border-hairline bg-canvas px-3 py-2">
            Girá con el mouse · pellizcá para hacer zoom
          </p>
        </div>
        <div
          className="mt-3 flex flex-wrap items-center justify-center gap-2"
          role="group"
          aria-label="Vistas de la prenda"
        >
          {VIEW_CHIPS.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={view === c.id}
              onClick={() => requestView(c.id)}
              className={`u-label min-h-11 border px-5 py-3 transition-colors ${
                view === c.id ? "border-ink bg-ink text-canvas" : "border-hairline hover:border-ink"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* ESCRITORIO: paneles laterales — el editor 2D ocupa la columna
            central (la más ancha): el lienzo de trabajo es la superficie
            imprimible completa de la prenda, no un cuadro reducido. */}
        <div className="mt-6 hidden gap-6 lg:grid lg:grid-cols-[300px_minmax(0,1fr)_340px]">
          <div className="space-y-6">
            <ProductSelector />
            <UploadDesign />
          </div>
          <div>
            <p className="u-strong">Editor 2D</p>
            <p className="u-micro mt-1 text-muted">
              Superficie imprimible completa — cobertura validada {Math.round(coverage * 100)}%.
              El punteado interior marca la zona recomendada.
            </p>
            <div className="mt-3">
              <Editor2D />
            </div>
          </div>
          <div className="space-y-6">
            <DesignToolbar />
            <LayerPanel />
            <CustomizationSummary />
          </div>
        </div>

        {/* MÓVIL: pestañas inferiores — navegación permanente entre
            herramientas. Cambiar de pestaña SOLO cambia el panel visible:
            el estado del diseño vive en el store y no se toca. */}
        <nav
          className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-canvas lg:hidden"
          style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
          aria-label="Herramientas del personalizador"
        >
          <div className="grid grid-cols-4">
            {MOBILE_TABS.map(([id, label]) => {
              const pressed = mobileTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={pressed}
                  aria-expanded={pressed}
                  onClick={() => setMobileTab(pressed ? null : id)}
                  className={`u-label min-h-14 border-b-2 py-4 transition-colors ${
                    pressed ? "border-ink font-bold" : "border-transparent text-muted"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </nav>

        {mobileTab ? (
          <section
            className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 mt-0 max-h-[56vh] overflow-y-auto overscroll-contain border-t border-hairline bg-canvas p-5 shadow-lg lg:hidden"
            aria-label={`Herramienta: ${MOBILE_TABS.find(([id]) => id === mobileTab)?.[1]}`}
          >
            <button
              type="button"
              className="u-label absolute right-4 top-3 border border-hairline px-3 py-2 transition-colors hover:border-ink"
              onClick={() => setMobileTab(null)}
            >
              Cerrar ×
            </button>
            {mobileTab === "prenda" ? <ProductSelector /> : null}
            {mobileTab === "estampar" ? <UploadDesign /> : null}
            {mobileTab === "editor" ? (
              <>
                <div className="mb-6 pr-20">
                  <p className="u-strong">Editor 2D</p>
                  <p className="u-micro mt-1 text-muted">
                    Superficie imprimible completa — cobertura validada {Math.round(coverage * 100)}%.
                    El punteado marca la zona recomendada.
                  </p>
                  <div className="mt-3">
                    <Editor2D />
                  </div>
                </div>
                <DesignToolbar />
                <div className="mt-6">
                  <LayerPanel />
                </div>
              </>
            ) : null}
            {mobileTab === "guardar" ? <CustomizationSummary /> : null}
          </section>
        ) : null}
      </main>

      <div className="hidden lg:block">
        <Footer />
      </div>

      <StudioToast toast={toast} />

      <p className="u-micro sr-only">
        Atajos: Ctrl+Z deshace, Ctrl+Shift+Z rehace, las flechas mueven el diseño
        seleccionado, Supr lo elimina, R lo rota.
      </p>
    </>
  );
}
