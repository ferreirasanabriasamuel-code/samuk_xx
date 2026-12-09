"use client";

/**
 * SELECTOR DE PRENDA — modelo, talle y color de la tela.
 *
 * Al cambiar de modelo se recarga el GLB con su propia configuración de
 * zonas (no hay un mapa de impresión universal) y los diseños existentes
 * se re-encuadran dentro de las zonas del nuevo modelo.
 */

import { useState } from "react";
import { fabricPalette, garmentList, sizeGuide, surfaceOrder, surfaceLabels } from "@/config/garments";
import { useStudio } from "@/lib/customizer/store";
import { Chip, PanelSection } from "./ui";
import { Tshirt } from "@/components/ui/Tshirt";

export function ProductSelector(): React.JSX.Element {
  const garment = useStudio((s) => s.garment);
  const size = useStudio((s) => s.size);
  const color = useStudio((s) => s.color);
  const setGarment = useStudio((s) => s.setGarment);
  const setSize = useStudio((s) => s.setSize);
  const setColor = useStudio((s) => s.setColor);
  const requestView = useStudio((s) => s.requestView);
  const setToast = useStudio((s) => s.setToast);
  const [guideOpen, setGuideOpen] = useState(false);
  const [custom, setCustom] = useState("#808080");
  const active = garmentList.find((gg) => gg.id === garment)!;

  return (
    <PanelSection title="Prenda" hint="Elegí el modelo sobre el que vas a estampar.">
      {/* MODELO */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label="Elegir modelo">
        {garmentList.map((g) => {
          const pressed = g.id === garment;
          return (
            <button
              key={g.id}
              type="button"
              aria-pressed={pressed}
              onClick={() => {
                setGarment(g.id);
                requestView("free");
              }}
              className={`garment-card flex min-h-11 flex-col gap-2 border p-3 text-left transition-colors ${
                pressed ? "border-ink bg-ink text-canvas" : "border-hairline hover:border-ink"
              }`}
            >
              <Tshirt tone="blanca" print className="mx-auto h-24 w-auto" />
              <span className="u-strong">{g.name}</span>
              <span className={`u-micro ${pressed ? "text-canvas/80" : "text-muted"}`}>{g.description}</span>
            </button>
          );
        })}
      </div>

      {/* TALLE */}
      <div className="mt-6">
        <div className="flex items-center justify-between">
          <p className="u-strong">Talle</p>
          <button
            type="button"
            className="u-label link-draw py-1"
            onClick={() => setGuideOpen(true)}
          >
            Guía de talles
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Elegir talle">
          {active.sizes.map((s) => (
            <Chip key={s} label={s} pressed={size === s} onClick={() => setSize(s)} className="min-w-14" />
          ))}
        </div>
        <p className="u-micro mt-2 text-muted">
          El talle queda guardado con la personalización.
        </p>
      </div>

      {/* COLOR */}
      <div className="mt-6">
        <p className="u-strong">Color de la tela</p>
        <div
          className="mt-3 flex flex-wrap gap-2"
          role="group"
          aria-label="Elegir color de la tela"
        >
          {fabricPalette.map((c) => {
            const pressed = c.hex.toLowerCase() === color.toLowerCase();
            return (
              <button
                key={c.hex}
                type="button"
                title={c.name}
                aria-label={`Color ${c.name}`}
                aria-pressed={pressed}
                onClick={() => setColor(c.hex)}
                className={`size-11 border-2 transition-transform ${pressed ? "-translate-y-0.5" : ""}`}
                style={{
                  background: c.hex,
                  borderColor: pressed ? "var(--ink)" : "var(--hairline)",
                }}
              />
            );
          })}
        </div>
        {/* color propio */}
        <div className="mt-3 flex items-center gap-2">
          <label className="u-label grid size-11 place-items-center border border-hairline">
            <input
              type="color"
              value={color.startsWith("#") ? color : custom}
              onChange={(e) => {
                setCustom(e.target.value);
                setColor(e.target.value);
              }}
              className="size-8 cursor-pointer appearance-none border-0 bg-transparent p-0"
              aria-label="Color personalizado de la tela"
            />
          </label>
          <input
            type="text"
            className="u-label w-28 border border-hairline px-3 py-3 bg-transparent text-ink"
            defaultValue={color}
            key={color}
            maxLength={7}
            aria-label="Código HEX del color"
            onBlur={(e) => {
              const v = e.target.value.trim();
              const hex = v.startsWith("#") ? v : `#${v}`;
              if (/^#[0-9a-fA-F]{6}$/.test(hex)) {
                setColor(hex.toLowerCase());
              } else {
                setToast({ kind: "error", text: "Código HEX inválido (usá formato #RRGGBB)." });
                e.target.value = color;
              }
            }}
          />
          <span className="u-micro text-muted">HEX propio</span>
        </div>
        <p className="u-micro mt-2 text-muted">
          El color tiñe la tela: los diseños mantienen sus colores originales.
        </p>
      </div>

      {/* GUÍA DE TALLES */}
      {guideOpen ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Guía de talles"
          onClick={() => setGuideOpen(false)}
        >
          <div
            className="max-h-[80vh] w-full max-w-lg overflow-auto border border-ink bg-canvas p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-baseline justify-between">
              <p className="u-strong u-strong-title">Guía de talles</p>
              <button type="button" className="u-label py-2" onClick={() => setGuideOpen(false)}>
                Cerrar
              </button>
            </div>
            <p className="u-body mt-2 text-muted">
              {active.name} — medidas en cm.
            </p>
            {garment === "kids" ? (
              /* Kids: sin medidas de producción todavía — NO se inventan valores. */
              <div className="mt-4">
                <p className="u-label">
                  Talles infantiles disponibles: 6 · 8 · 10 · 12 · 14 · 16
                </p>
                <p className="u-micro mt-2 text-muted">
                  Medidas de producción del talle infantil pendientes de confirmar
                  con el taller; en cuanto estén se publican en esta guía.
                </p>
              </div>
            ) : (
              <table className="mt-4 w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-ink">
                    {["Talle", "Ancho de pecho", "Largo", "Manga", "Hombro"].map((h) => (
                      <th key={h} scope="col" className="u-label py-2 pr-2 font-bold">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sizeGuide[garment].map((row) => (
                    <tr key={row.size} className="border-b border-hairline">
                      <td className="u-label py-2 pr-2 font-semibold">{row.size}</td>
                      <td className="u-label py-2 pr-2">{row.chest}</td>
                      <td className="u-label py-2 pr-2">{row.length}</td>
                      <td className="u-label py-2 pr-2">{row.sleeve}</td>
                      <td className="u-label py-2 pr-2">{row.shoulder}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p className="u-micro mt-4 font-bold" style={{ color: "#c8102e" }}>
              VALORES PROVISIONALES — a confirmar con las medidas de producción reales.
            </p>
            <p className="u-micro mt-2 text-muted">
              El modelo 3D es una representación de la prenda; no simula las medidas
              exactas del talle elegido.
            </p>
          </div>
        </div>
      ) : null}
    </PanelSection>
  );
}

/** Selector de superficie activa (pecho/espalda/mangas). */
export function SurfaceSelector({ compact = false }: { compact?: boolean }): React.JSX.Element {
  const activeSurface = useStudio((s) => s.activeSurface);
  const setActiveSurface = useStudio((s) => s.setActiveSurface);
  const designs = useStudio((s) => s.designs);
  return (
    <div className={`grid ${compact ? "grid-cols-2" : "grid-cols-2"} gap-2`} role="group" aria-label="Elegir superficie de estampado">
      {surfaceOrder.map((sid) => {
        const count = designs.filter((d) => d.surface === sid).length;
        return (
          <button
            key={sid}
            type="button"
            aria-pressed={activeSurface === sid}
            onClick={() => setActiveSurface(sid)}
            className={`u-label flex min-h-11 items-center justify-between gap-2 border px-3 py-3 transition-colors ${
              activeSurface === sid ? "border-ink bg-ink text-canvas" : "border-hairline hover:border-ink"
            }`}
          >
            <span>{surfaceLabels[sid]}</span>
            <span className={`u-micro ${activeSurface === sid ? "text-canvas/80" : "text-muted"}`}>
              {count > 0 ? `${count}` : "—"}
            </span>
          </button>
        );
      })}
    </div>
  );
}
