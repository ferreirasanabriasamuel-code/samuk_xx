"use client";

/**
 * LAYOUT DEL ESTUDIO — FERREIRA CUSTOM STUDIO.
 *
 * Composición de escritorio: herramientas a la izquierda, la camiseta al
 * centro (protagonista visual), editor 2D + capas + resumen a la derecha.
 * En móvil: visor arriba y pestañas inferiores (Prenda · Estampar · Editor
 * · Guardar) con paneles plegables, siguiendo el sistema de la tienda.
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
import { StudioIntro } from "./StudioIntro";
import { StudioToast } from "./ui";
import type { ProductView } from "@/types/customizer";

const VIEW_CHIPS: { id: ProductView; label: string }[] = [
  { id: "free", label: "Libre" },
  { id: "front", label: "Frente" },
  { id: "neck", label: "Cuello" },
  { id: "back", label: "Espalda" },
];

type MobileTab = "prenda" | "estampar" | "editor" | "guardar";

export default function CustomizerLayout(): React.JSX.Element {
  const garment = useStudio((s) => s.garment);
  const designs = useStudio((s) => s.designs);
  const assets = useStudio((s) => s.assets);
  const view = useStudio((s) => s.view);
  const requestView = useStudio((s) => s.requestView);
  const activeSurface = useStudio((s) => s.activeSurface);
  const toast = useStudio((s) => s.toast);
  const started = useStudio((s) => s.started);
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
    // Recuperar borrador UNA vez al montar. Si hay trabajo, queda en la
    // mesa pero la sesión arranca igual en la presentación: la intro
    // avisa («tenés un diseño guardado») y EMPEZAR A PERSONALIZAR
    // entra al editor sin perder nada.
    void loadDraft().then((snap) => {
      restored.current = true;
      if (!snap || snap.designs.length === 0) return;
      useStudio.getState().loadSnapshot(snap);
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
      if (!useStudio.getState().started) return; // sin editor no hay atajos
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
  }, []);

  /* ── avisos que se apagan solos ────────────────────────────────────── */

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => useStudio.getState().setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  const coverage = garments[garment].zoneCoverage[activeSurface];

  /* Salir del editor volviendo a la presentación. Con trabajo en la mesa
     pide confirmación: nada se borra, el borrador autosave lo conserva. */
  const exitEditor = () => {
    if (useStudio.getState().designs.length > 0) {
      const ok = window.confirm(
        "¿Volver a la presentación? Tu diseño queda guardado en la mesa; volvé a entrar para seguir con él.",
      );
      if (!ok) return;
    }
    setMobileTab(null);
    useStudio.getState().setStarted(false);
    window.scrollTo(0, 0);
  };

  if (!started) {
    return (
      <>
        <Header
          nav={[
            { label: "Tienda", href: "/" },
            { label: "Catálogo", href: "/#catalogo" },
            { label: "Personalizador", href: "/personalizador/" },
          ]}
        />
        <main id="contenido" className="flex-1">
          <StudioIntro onStart={() => useStudio.getState().setStarted(true)} />
        </main>
        <Footer />
        <StudioToast toast={toast} />
      </>
    );
  }

  return (
    <>
      <Header
        nav={[
          { label: "Tienda", href: "/" },
          { label: "Catálogo", href: "/#catalogo" },
          { label: "Personalizador", href: "/personalizador/" },
        ]}
      />

      <main id="contenido" className="wrap flex-1 pb-24 lg:pb-10">
        {/* Título del apartado — identidad de la tienda */}
        <header className="border-b border-hairline py-6 lg:py-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="u-script text-[clamp(1.6rem,3vw,2.25rem)] leading-[1.1] text-muted">
                Custom Studio
              </p>
              <h1 className="u-strong u-strong-title mt-2 flex items-center gap-3">
                <Logo className="h-[22px] w-auto" aria-hidden="true" />
                <span>Diseñá tu {site.brandName}</span>
              </h1>
              <p className="u-body mt-2 max-w-xl text-muted">
                Elegí modelo, talle y color, subí tus PNG y colocálos sobre la
                prenda. Lo que ves en el editor es lo que se estampa.
              </p>
            </div>
            <button type="button" onClick={exitEditor} className="btn btn-ghost shrink-0">
              ← Presentación
            </button>
          </div>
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

        {/* ESCRITORIO: paneles laterales */}
        <div className="mt-6 hidden gap-6 lg:grid lg:grid-cols-[300px_minmax(0,1fr)_340px]">
          <div className="space-y-6">
            <ProductSelector />
            <UploadDesign />
          </div>
          <div aria-hidden="true" />
          <div className="space-y-6">
            <div>
              <p className="u-strong">Editor 2D</p>
              <p className="u-micro mt-1 text-muted">
                Zona real de impresión — cobertura validada {Math.round(coverage * 100)}%.
              </p>
              <div className="mt-3">
                <Editor2D />
              </div>
            </div>
            <DesignToolbar />
            <LayerPanel />
            <CustomizationSummary />
          </div>
        </div>

        {/* MÓVIL: pestañas inferiores */}
        <div className="mt-6 lg:hidden">
          <nav
            className="sticky bottom-0 z-40 -mx-5 grid grid-cols-4 border-t border-hairline bg-canvas"
            aria-label="Paneles del personalizador"
          >
            {([
              ["prenda", "Prenda"],
              ["estampar", "Estampar"],
              ["editor", "Editor"],
              ["guardar", "Guardar"],
            ] as [MobileTab, string][]).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={mobileTab === id}
                aria-expanded={mobileTab === id}
                onClick={() => setMobileTab(mobileTab === id ? null : id)}
                className={`u-label min-h-14 border-b-2 py-4 transition-colors ${
                  mobileTab === id ? "border-ink font-bold" : "border-transparent text-muted"
                }`}
              >
                {label}
              </button>
            ))}
          </nav>
          {mobileTab ? (
            <div className="fixed bottom-14 left-0 right-0 z-40 max-h-[52vh] overflow-auto border-t border-hairline bg-canvas p-5">
              {mobileTab === "prenda" ? <ProductSelector /> : null}
              {mobileTab === "estampar" ? <UploadDesign /> : null}
              {mobileTab === "editor" ? (
                <>
                  <div className="mb-6">
                    <p className="u-strong">Editor 2D</p>
                    <p className="u-micro mt-1 text-muted">
                      Zona de impresión validada {Math.round(coverage * 100)}%.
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
            </div>
          ) : null}
        </div>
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
