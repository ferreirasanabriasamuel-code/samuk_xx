"use client";

/**
 * RESUMEN DE PERSONALIZACIÓN + GUARDADO + EXPORTACIÓN.
 *
 · Muestra el estado real de la prenda (modelo, talle, color, superficies
 ·   con diseño) y una vista previa capturada del visor 3D.
 · Guarda/recupera por nombre (IndexedDB) y mantiene un borrador
 ·   automático para no perder el trabajo.
 · Exporta los PNG de producción por superficie a resolución completa
 ·   (DPI y medidas físicas configurables — hoy provisionales).
 · Preparado para el carrito: el manifiesto JSON acompaña el pedido.
 */

import { useEffect, useState } from "react";
import { exportConfig, garments, surfaceLabels } from "@/config/garments";
import { useStudio } from "@/lib/customizer/store";
import { getComposer } from "@/lib/customizer/texture-composer";
import { exportProductionFiles, downloadFiles } from "@/lib/customizer/export";
import {
  composePresentationImage,
  presentationFileName,
} from "@/lib/customizer/presentation";
import { captureProductShot, captureViewerThumbnail } from "./Viewer3D";
import { deleteSaved, listSaved, saveNamed } from "@/lib/customizer/storage";
import type { SavedDesign } from "@/types/customizer";
import { PanelSection } from "./ui";
import { site } from "@/config/site";

export function CustomizationSummary(): React.JSX.Element {
  const garment = useStudio((s) => s.garment);
  const size = useStudio((s) => s.size);
  const color = useStudio((s) => s.color);
  const designs = useStudio((s) => s.designs);
  const [thumb, setThumb] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [saved, setSaved] = useState<SavedDesign[]>([]);
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState<{ url: string; name: string } | null>(null);
  const [sheetBusy, setSheetBusy] = useState(false);
  const g = garments[garment];

  const refreshSaved = () => {
    void listSaved().then(setSaved);
  };
  useEffect(refreshSaved, []);

  // vista previa del visor (se actualiza con cada vista de producto)
  const viewSeq = useStudio((s) => s.viewSeq);
  useEffect(() => {
    const t = setTimeout(() => {
      const data = captureViewerThumbnail();
      if (data) setThumb(data);
    }, 900);
    return () => clearTimeout(t);
  }, [viewSeq, designs]);

  const perSurface = (["front", "back", "sleeveL", "sleeveR"] as const).map((s) => ({
    surface: s,
    count: designs.filter((d) => d.surface === s && d.visible).length,
  }));

  const waNumber = site.contact.whatsapp.number.replace(/[^\d]/g, "");
  const waText = encodeURIComponent(
    `Hola, quiero consultar por una personalización: ${g.name}, talle ${size}, tela ${color}, ` +
      `${designs.length} diseño${designs.length === 1 ? "" : "s"} ` +
      `(${perSurface.filter((p) => p.count > 0).map((p) => `${surfaceLabels[p.surface]}: ${p.count}`).join(", ") || "sin definir"}).`,
  );

  const doSave = async () => {
    const n = name.trim() || `Diseño del ${new Date().toLocaleDateString("es-PY")}`;
    setBusy(true);
    await saveNamed(n, useStudio.getState().getSnapshot());
    useStudio.getState().setToast({ kind: "info", text: `Guardado como «${n}».` });
    setName("");
    setBusy(false);
    refreshSaved();
  };

  /**
   * LÁMINA DE PRESENTACIÓN — la imagen profesional del diseño.
   *
   * Captura el renderer real del visor (mismo modelo, color y estampados)
   * desde frente y espalda con una cámara auxiliar — la cámara del cliente
   * no se toca — y compone la ficha PNG. Si algo falla, avisa y el diseño
   * sigue intacto: no se pierde nada del editor.
   */
  const makeSheet = async () => {
    if (sheetBusy) return;
    setSheetBusy(true);
    useStudio
      .getState()
      .setToast({ kind: "info", text: "Generando la imagen del diseño…" });
    try {
      const front = captureProductShot("front", 900);
      const back = captureProductShot("back", 900);
      if (!front || !back) throw new Error("sin capturas");
      const blob = await composePresentationImage({
        front,
        back,
        garment: garments[useStudio.getState().garment],
        size: useStudio.getState().size,
        color: useStudio.getState().color,
      });
      if (sheet) URL.revokeObjectURL(sheet.url);
      const url = URL.createObjectURL(blob);
      setSheet({ url, name: presentationFileName(g, useStudio.getState().size) });
      useStudio
        .getState()
        .setToast({ kind: "info", text: "Imagen lista: podés descargarla." });
    } catch {
      useStudio.getState().setToast({
        kind: "error",
        text: "No se pudo generar la imagen. Tu diseño quedó intacto.",
      });
    } finally {
      setSheetBusy(false);
    }
  };

  const downloadSheet = () => {
    if (!sheet) return;
    const a = document.createElement("a");
    a.href = sheet.url;
    a.download = sheet.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const doExport = async () => {
    const store = useStudio.getState();
    const composer = getComposer();
    await composer.ensureAssets(Object.values(store.assets));
    setBusy(true);
    try {
      const files = await exportProductionFiles({
        garment: garments[store.garment],
        designs: store.designs,
        assets: store.assets,
        images: new Map(
          Object.values(store.assets)
            .map((a) => [a.id, composer.image(a.id)] as const)
            .filter((pair): pair is [string, HTMLImageElement | ImageBitmap] => Boolean(pair[1])),
        ),
        size: store.size,
        color: store.color,
      });
      if (files.length === 0) {
        store.setToast({ kind: "error", text: "No hay diseños visibles para exportar." });
        return;
      }
      downloadFiles(files);
      store.setToast({
        kind: "info",
        text: `Se descargaron ${files.length} archivo${files.length === 1 ? "" : "s"} de producción.`,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <PanelSection title="Resumen" hint="Estado de tu personalización.">
      {/* datos de la prenda */}
      <dl className="u-label space-y-1.5">
        <div className="grid grid-cols-[6.5rem_1fr] gap-x-2">
          <dt className="text-muted">Modelo</dt>
          <dd className="font-semibold">{g.name}</dd>
        </div>
        <div className="grid grid-cols-[6.5rem_1fr] gap-x-2">
          <dt className="text-muted">Talle</dt>
          <dd className="font-semibold">{size}</dd>
        </div>
        <div className="grid grid-cols-[6.5rem_1fr] items-center gap-x-2">
          <dt className="text-muted">Tela</dt>
          <dd className="flex items-center gap-2 font-semibold">
            <span
              className="inline-block size-4 border border-hairline"
              style={{ background: color }}
              aria-hidden="true"
            />
            <span>{color.toUpperCase()}</span>
          </dd>
        </div>
        <div className="grid grid-cols-[6.5rem_1fr] gap-x-2">
          <dt className="text-muted">Diseños</dt>
          <dd className="font-semibold">
            {designs.length === 0
              ? "Ninguno todavía"
              : perSurface
                  .filter((p) => p.count > 0)
                  .map((p) => `${surfaceLabels[p.surface]}: ${p.count}`)
                  .join(" · ")}
          </dd>
        </div>
      </dl>

      {/* vista previa */}
      <div className="mt-3 border border-hairline bg-packshot">
        <div className="relative grid aspect-[4/3] place-items-center overflow-hidden">
          {thumb ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={thumb} alt="Vista previa de la personalización" className="h-full w-full object-contain" />
          ) : (
            <p className="u-micro text-muted">Vista previa del modelo</p>
          )}
        </div>
      </div>
      <button
        type="button"
        className="u-label link-draw py-2"
        onClick={() => {
          const data = captureViewerThumbnail();
          if (data) setThumb(data);
        }}
      >
        Actualizar vista previa
      </button>

      {/* guardar con nombre */}
      <div className="mt-4 border-t border-hairline pt-4">
        <p className="u-strong">Guardar diseño</p>
        <div className="mt-3 flex gap-2">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="NOMBRE DEL DISEÑO"
            maxLength={48}
            className="field flex-1"
            aria-label="Nombre del diseño guardado"
          />
          <button type="button" className="btn btn-ghost" onClick={() => void doSave()} disabled={busy}>
            Guardar
          </button>
        </div>

        {saved.length > 0 ? (
          <ul className="mt-4 space-y-1">
            {saved.map((s) => (
              <li key={s.id} className="u-label flex items-center justify-between gap-2 border border-hairline p-2">
                <span className="min-w-0 flex-1 truncate font-semibold">{s.name}</span>
                <button
                  type="button"
                  className="u-micro py-2 text-muted underline hover:text-ink"
                  onClick={() => {
                    useStudio.getState().loadSnapshot(s.snapshot);
                    useStudio.getState().setToast({ kind: "info", text: `«${s.name}» recuperado.` });
                  }}
                >
                  Abrir
                </button>
                <button
                  type="button"
                  className="u-micro py-2 text-muted underline hover:text-ink"
                  onClick={() => {
                    void deleteSaved(s.id).then(refreshSaved);
                  }}
                  aria-label={`Eliminar ${s.name}`}
                >
                  Eliminar
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        {/* IMAGEN DE PRESENTACIÓN — cierre de la experiencia: la lámina
            PNG profesional (frente + espalda + ficha) que el cliente se
            lleva. Generada desde el renderer real, sin JSON visible. */}
        <div className="mt-4 border-t border-hairline pt-4">
          <p className="u-strong">Imagen del diseño</p>
          <p className="u-micro mt-2 text-muted">
            Frente y espalda de tu creación con su ficha de detalles,
            lista para compartir.
          </p>
          <button
            type="button"
            className="btn btn-primary mt-3 w-full"
            onClick={() => void makeSheet()}
            disabled={sheetBusy}
          >
            {sheetBusy ? "Generando imagen…" : "Generar imagen del diseño"}
          </button>
          {sheetBusy ? (
            <p className="u-micro mt-2 animate-pulse text-muted" role="status">
              Capturando el modelo 3D…
            </p>
          ) : null}
          {sheet && !sheetBusy ? (
            <div className="mt-3 border border-hairline bg-packshot">
              <div className="grid place-items-center overflow-hidden p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={sheet.url}
                  alt="Imagen de presentación del diseño personalizado"
                  className="h-auto max-h-64 w-full object-contain"
                />
              </div>
            </div>
          ) : null}
          {sheet && !sheetBusy ? (
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="u-micro min-w-0 truncate text-muted">{sheet.name}</span>
              <button type="button" className="btn btn-ghost shrink-0" onClick={downloadSheet}>
                Descargar PNG
              </button>
            </div>
          ) : null}
        </div>

        <button
          type="button"
          className="u-label link-draw py-2"
          onClick={() => {
            if (
              designs.length === 0 ||
              window.confirm("¿Empezar una personalización nueva? Se descartan los cambios no guardados.")
            ) {
              useStudio.getState().resetStudio();
            }
          }}
        >
          Nueva personalización
        </button>
      </div>

      {/* exportación + consulta */}
      <div className="mt-4 flex flex-col gap-2 border-t border-hairline pt-4">
        <button type="button" className="btn btn-primary w-full" onClick={() => void doExport()} disabled={busy}>
          Descargar archivos de producción
        </button>
        <p className="u-micro text-muted">
          PNG por superficie a {exportConfig.dpi} DPI con medidas físicas provisionales
          (configurables) + manifiesto del pedido. Las imágenes mantienen su
          resolución original.
        </p>
        <a
          href={`https://wa.me/${waNumber}?text=${waText}`}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-buy w-full"
        >
          Consultar por WhatsApp
        </a>
      </div>
    </PanelSection>
  );
}
