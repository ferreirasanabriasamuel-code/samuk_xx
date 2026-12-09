"use client";

/**
 * CARGA DE DISEÑOS PNG — validación, previsualización y colocación.
 *
 * Se acepta solo PNG (hasta 10 MB, 32–4096 px). Antes de incorporarlo se
 * muestra una previsualización con sus datos reales; el archivo original
 * se conserva intacto (dataURL) y el editor trabaja con una miniatura.
 * En modo PREDETERMINADO se elige primero la ubicación (pecho, espalda o
 * mangas) y el diseño se coloca en su posición recomendada; en modo LIBRE
 * entra en la superficie activa y se acomoda a mano.
 */

import { useRef, useState } from "react";
import type { DesignAsset, SurfaceId } from "@/types/customizer";
import { surfaceLabels, surfaceOrder } from "@/config/garments";
import { useStudio } from "@/lib/customizer/store";
import { validateImageFile } from "@/lib/customizer/image-validation";
import { Chip, PanelSection } from "./ui";
import { SurfaceSelector } from "./ProductSelector";

function PendingPreview({
  asset,
  target,
  onConfirm,
  onCancel,
}: {
  asset: DesignAsset;
  target: SurfaceId;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Previsualización del diseño"
    >
      <div className="w-full max-w-sm border border-ink bg-canvas p-6">
        <p className="u-strong u-strong-title">Previsualización</p>
        <div className="mt-4 grid place-items-center border border-hairline bg-packshot p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={asset.thumb}
            alt={`Vista previa de ${asset.name}`}
            style={{ maxHeight: "180px", maxWidth: "100%", objectFit: "contain" }}
          />
        </div>
        <dl className="mt-4 space-y-1">
          <div className="u-label grid grid-cols-[7rem_1fr] gap-x-2">
            <dt className="text-muted">Archivo</dt>
            <dd className="break-all font-semibold">{asset.name}</dd>
          </div>
          <div className="u-label grid grid-cols-[7rem_1fr] gap-x-2">
            <dt className="text-muted">Dimensiones</dt>
            <dd className="font-semibold">
              {asset.width} × {asset.height} px
            </dd>
          </div>
          <div className="u-label grid grid-cols-[7rem_1fr] gap-x-2">
            <dt className="text-muted">Peso</dt>
            <dd className="font-semibold">{(asset.bytes / 1024).toFixed(0)} KB</dd>
          </div>
          <div className="u-label grid grid-cols-[7rem_1fr] gap-x-2">
            <dt className="text-muted">Ubicación</dt>
            <dd className="font-semibold">{surfaceLabels[target]}</dd>
          </div>
        </dl>
        <div className="mt-6 grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-ghost w-full" onClick={onCancel}>
            Cancelar
          </button>
          <button type="button" className="btn btn-primary w-full" onClick={onConfirm}>
            Añadir diseño
          </button>
        </div>
      </div>
    </div>
  );
}

export function UploadDesign(): React.JSX.Element {
  const inputRef = useRef<HTMLInputElement>(null);
  const mode = useStudio((s) => s.mode);
  const activeSurface = useStudio((s) => s.activeSurface);
  const addAsset = useStudio((s) => s.addAsset);
  const addDesign = useStudio((s) => s.addDesign);
  const setToast = useStudio((s) => s.setToast);
  const [pending, setPending] = useState<DesignAsset | null>(null);
  const [target, setTarget] = useState<SurfaceId>(activeSurface);
  const [busy, setBusy] = useState(false);

  const openPicker = (surface: SurfaceId) => {
    setTarget(surface);
    inputRef.current?.click();
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    // en modo libre el destino es siempre la superficie activa; en modo
    // predeterminado se respetó la ubicación elegida al abrir el selector
    if (mode === "free") setTarget(activeSurface);
    setBusy(true);
    const res = await validateImageFile(file);
    setBusy(false);
    if (!res.ok || !res.asset) {
      setToast({ kind: "error", text: res.error ?? "No se pudo leer el archivo." });
      return;
    }
    setPending(res.asset);
  };

  const confirmPending = () => {
    if (!pending) return;
    addAsset(pending);
    addDesign(pending.id, target);
    setToast({ kind: "info", text: `Diseño añadido a ${surfaceLabels[target].toLowerCase()}.` });
    setPending(null);
  };

  return (
    <PanelSection
      title="Tu diseño"
      hint="PNG transparente, hasta 10 MB. Se conserva el archivo original."
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/png,.png"
        className="sr-only"
        aria-label="Subir diseño PNG"
        onChange={(e) => {
          void onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {/* Modo de colocación */}
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Modo de colocación">
        <Chip
          label="Libre"
          title="Colocás el diseño donde quieras dentro del área imprimible"
          pressed={mode === "free"}
          onClick={() => useStudio.getState().setMode("free")}
        />
        <Chip
          label="Predeterminado"
          title="Ubicaciones recomendadas por superficie"
          pressed={mode === "preset"}
          onClick={() => useStudio.getState().setMode("preset")}
        />
      </div>

      {mode === "free" ? (
        <>
          <button
            type="button"
            className="btn btn-primary mt-3 w-full"
            onClick={() => openPicker(activeSurface)}
            disabled={busy}
          >
            Subir PNG → {surfaceLabels[activeSurface]}
          </button>
          <div className="mt-4">
            <p className="u-micro mb-2 text-muted">SUPERFICIE ACTIVA</p>
            <SurfaceSelector compact />
          </div>
        </>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label="Elegir ubicación predeterminada">
          {surfaceOrder.map((sid) => (
            <Chip
              key={sid}
              label={`→ ${surfaceLabels[sid]}`}
              title={`Subir un diseño para ${surfaceLabels[sid]}`}
              pressed={false}
              onClick={() => openPicker(sid)}
            />
          ))}
        </div>
      )}

      {pending ? (
        <PendingPreview
          asset={pending}
          target={target}
          onConfirm={confirmPending}
          onCancel={() => setPending(null)}
        />
      ) : null}
    </PanelSection>
  );
}
