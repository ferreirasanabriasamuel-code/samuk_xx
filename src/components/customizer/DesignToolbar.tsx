"use client";

/**
 * BARRA DE HERRAMIENTAS del diseño seleccionado + PANEL DE CAPAS.
 *
 * Todo opera sobre el store único: los cambios se reflejan a la vez en el
 * editor 2D, en el visor 3D y en el resumen. Los controles siguen el
 * patrón de la tienda (chips u-label, iconos 44px, sin radios).
 */

import { surfaceShort } from "@/config/garments";
import { useStudio } from "@/lib/customizer/store";
import { IconButton, PanelSection } from "./ui";

/* Iconos minimalistas de trazo, mismo lenguaje del sitio */
function strokeIcon(d: string): React.JSX.Element {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

const Icons = {
  undo: "M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3",
  redo: "m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3",
  center: "M12 3v18M3 12h18M8 8l4-4 4 4M8 16l4 4 4-4M6 6l2 2M18 6l-2 2",
  left: "M4 4v16M12 9H4M12 15H4M20 12h-8",
  hcenter: "M4 4v16M20 4v16M12 7v10M9 9l3-3 3 3M9 15l3 3 3-3",
  right: "M20 4v16M12 9h8M12 15h8M4 12h8",
  top: "M4 4h16M9 12V4M15 12V4M12 20v-8",
  vcenter: "M4 4h16M4 20h16M12 7v10M9 9l3 3 3-3M9 15l3 3 3-3",
  bottom: "M4 20h16M9 12v8M15 12v8M12 4v8",
  bigger: "M10 4H4v6M14 4h6v6M4 14v6h6M20 14v6h-6M9 15l6-6",
  smaller: "M7 7 4 4M4 4h4M4 4v4M17 17l3 3M20 20h-4M20 20v-4",
  rotateL: "M4 4v6h6M4 10a8 8 0 1 1 2 6",
  rotateR: "M20 4v6h-6M20 10a8 8 0 1 0-2 6",
  duplicate: "M8 8h12v12H8zM4 16V4h12",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  eyeOff: "M3 3l18 18M10.5 10.6A3 3 0 0 0 14 14.9M5.7 5.7C3.8 7.2 2 12 2 12s3.5 7 10 7c2 0 3.7-.6 5.1-1.4M20.9 16.4C21.6 15 22 12 22 12s-3.5-7-10-7c-.7 0-1.3 0-1.9.2",
  lock: "M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5zM12 15v3",
  unlock: "M7 11V8a5 5 0 0 1 9.9-1M5 11h14v10H5zM12 15v3",
  up: "M12 20V6M6 12l6-6 6 6",
  down: "M12 4v14M6 10l6 6 6-6",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6",
};

export function DesignToolbar(): React.JSX.Element {
  const selectedId = useStudio((s) => s.selectedId);
  const designs = useStudio((s) => s.designs);
  const canUndo = useStudio((s) => s.canUndo);
  const canRedo = useStudio((s) => s.canRedo);
  const undo = useStudio((s) => s.undo);
  const redo = useStudio((s) => s.redo);
  const d = designs.find((x) => x.id === selectedId) ?? null;

  return (
    <PanelSection
      title="Herramientas"
      hint={
        d
          ? `Diseño en ${surfaceShort[d.surface]} — ${Math.round(d.scale * 100)}% del área · ${Math.round(d.rotation)}°`
          : "Sin diseño seleccionado."
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        {/* historial (global, no depende de la selección) */}
        <IconButton label="Deshacer" onClick={undo} disabled={!canUndo}>
          {strokeIcon(Icons.undo)}
        </IconButton>
        <IconButton label="Rehacer" onClick={redo} disabled={!canRedo}>
          {strokeIcon(Icons.redo)}
        </IconButton>

        {d ? (
          <>
            <span className="mx-1 h-8 w-px bg-hairline" aria-hidden="true" />
            {/* alineación */}
            <IconButton label="Alinear a la izquierda" onClick={() => useStudio.getState().align(d.id, "left")}>
              {strokeIcon(Icons.left)}
            </IconButton>
            <IconButton label="Centrar horizontalmente" onClick={() => useStudio.getState().align(d.id, "hcenter")}>
              {strokeIcon(Icons.hcenter)}
            </IconButton>
            <IconButton label="Alinear a la derecha" onClick={() => useStudio.getState().align(d.id, "right")}>
              {strokeIcon(Icons.right)}
            </IconButton>
            <IconButton label="Alinear arriba" onClick={() => useStudio.getState().align(d.id, "top")}>
              {strokeIcon(Icons.top)}
            </IconButton>
            <IconButton label="Centrar verticalmente" onClick={() => useStudio.getState().align(d.id, "vcenter")}>
              {strokeIcon(Icons.vcenter)}
            </IconButton>
            <IconButton label="Alinear abajo" onClick={() => useStudio.getState().align(d.id, "bottom")}>
              {strokeIcon(Icons.bottom)}
            </IconButton>

            <span className="mx-1 h-8 w-px bg-hairline" aria-hidden="true" />
            {/* escala y rotación */}
            <IconButton
              label="Reducir"
              onClick={() => useStudio.getState().updateDesign(d.id, { scale: d.scale / 1.15 })}
            >
              {strokeIcon(Icons.smaller)}
            </IconButton>
            <IconButton
              label="Agrandar"
              onClick={() => useStudio.getState().updateDesign(d.id, { scale: d.scale * 1.15 })}
            >
              {strokeIcon(Icons.bigger)}
            </IconButton>
            <IconButton
              label="Rotar 15° a la izquierda"
              onClick={() => useStudio.getState().updateDesign(d.id, { rotation: d.rotation - 15 })}
            >
              {strokeIcon(Icons.rotateL)}
            </IconButton>
            <IconButton
              label="Rotar 15° a la derecha"
              onClick={() => useStudio.getState().updateDesign(d.id, { rotation: d.rotation + 15 })}
            >
              {strokeIcon(Icons.rotateR)}
            </IconButton>

            {/* controles numéricos */}
            <label className="u-micro flex items-center gap-1" aria-label="Escala en porcentaje del área imprimible">
              <span className="text-muted">%</span>
              <input
                type="number"
                min={2}
                max={100}
                value={Math.round(d.scale * 100)}
                onChange={(e) => useStudio.getState().updateDesign(d.id, { scale: Number(e.target.value) / 100 })}
                className="u-label w-16 border border-hairline bg-transparent px-2 py-2 text-ink"
              />
            </label>
            <label className="u-micro flex items-center gap-1" aria-label="Rotación en grados">
              <span className="text-muted">°</span>
              <input
                type="number"
                min={-180}
                max={180}
                value={Math.round(d.rotation)}
                onChange={(e) => useStudio.getState().updateDesign(d.id, { rotation: Number(e.target.value) })}
                className="u-label w-16 border border-hairline bg-transparent px-2 py-2 text-ink"
              />
            </label>

            <span className="mx-1 h-8 w-px bg-hairline" aria-hidden="true" />
            {/* capa y estado */}
            <IconButton
              label={d.visible ? "Ocultar diseño" : "Mostrar diseño"}
              pressed={!d.visible}
              onClick={() => useStudio.getState().setVisibility(d.id, !d.visible)}
            >
              {strokeIcon(d.visible ? Icons.eye : Icons.eyeOff)}
            </IconButton>
            <IconButton
              label={d.locked ? "Desbloquear diseño" : "Bloquear diseño"}
              pressed={d.locked}
              onClick={() => useStudio.getState().setLocked(d.id, !d.locked)}
            >
              {strokeIcon(d.locked ? Icons.lock : Icons.unlock)}
            </IconButton>
            <IconButton label="Subir capa" onClick={() => useStudio.getState().reorder(d.id, "up")}>
              {strokeIcon(Icons.up)}
            </IconButton>
            <IconButton label="Bajar capa" onClick={() => useStudio.getState().reorder(d.id, "down")}>
              {strokeIcon(Icons.down)}
            </IconButton>
            <IconButton label="Duplicar" onClick={() => useStudio.getState().duplicateDesign(d.id)}>
              {strokeIcon(Icons.duplicate)}
            </IconButton>
            <IconButton label="Eliminar" tone="danger" onClick={() => useStudio.getState().removeDesign(d.id)}>
              {strokeIcon(Icons.trash)}
            </IconButton>
          </>
        ) : null}
      </div>
    </PanelSection>
  );
}

export function LayerPanel(): React.JSX.Element {
  const designs = useStudio((s) => s.designs);
  const assets = useStudio((s) => s.assets);
  const selectedId = useStudio((s) => s.selectedId);

  const list = [...designs].sort((a, b) => {
    if (a.surface !== b.surface) return a.surface.localeCompare(b.surface);
    return b.order - a.order;
  });

  return (
    <PanelSection title="Capas" hint={`${designs.length} diseño${designs.length === 1 ? "" : "s"} en la prenda.`}>
      {list.length === 0 ? (
        <p className="u-label text-muted">Todavía no subiste diseños.</p>
      ) : (
        <ul className="max-h-64 space-y-1 overflow-auto pr-1">
          {list.map((d) => {
            const asset = assets[d.assetId];
            const selected = d.id === selectedId;
            return (
              <li key={d.id}>
                <div
                  className={`flex items-center gap-2 border p-1.5 transition-colors ${
                    selected ? "border-ink" : "border-hairline hover:border-muted"
                  }`}
                >
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    onClick={() => useStudio.getState().selectDesign(d.id)}
                    aria-label={`Seleccionar ${asset?.name ?? "diseño"} de ${surfaceShort[d.surface]}`}
                  >
                    <span className="grid size-11 shrink-0 place-items-center bg-packshot">
                      {asset ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={asset.thumb} alt="" className="max-h-9 max-w-9 object-contain" />
                      ) : null}
                    </span>
                    <span className="min-w-0">
                      <span className="u-label block truncate font-semibold">{asset?.name ?? "—"}</span>
                      <span className="u-micro block text-muted">
                        {surfaceShort[d.surface]} · capa {d.order}
                        {!d.visible ? " · oculto" : ""}
                        {d.locked ? " · bloqueado" : ""}
                      </span>
                    </span>
                  </button>
                  <IconButton
                    label={d.visible ? "Ocultar" : "Mostrar"}
                    pressed={!d.visible}
                    onClick={() => useStudio.getState().setVisibility(d.id, !d.visible)}
                  >
                    {strokeIcon(d.visible ? Icons.eye : Icons.eyeOff)}
                  </IconButton>
                  <IconButton
                    label={d.locked ? "Desbloquear" : "Bloquear"}
                    pressed={d.locked}
                    onClick={() => useStudio.getState().setLocked(d.id, !d.locked)}
                  >
                    {strokeIcon(d.locked ? Icons.lock : Icons.unlock)}
                  </IconButton>
                  <IconButton label="Eliminar" tone="danger" onClick={() => useStudio.getState().removeDesign(d.id)}>
                    {strokeIcon(Icons.trash)}
                  </IconButton>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </PanelSection>
  );
}
