"use client";

/**
 * ÁTOMOS UI del estudio — comparten el lenguaje visual de FERREIRA:
 * tokens canvas/ink/hairline/packshot, tipografías u-label/u-strong,
 * botones rectos (sin radios) y estados accesibles (aria-pressed).
 */

import type { ReactNode } from "react";

/** Sección de panel con título de catálogo. */
export function PanelSection({
  title,
  hint,
  children,
  action,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section aria-label={title}>
      <div className="flex items-baseline justify-between gap-2 border-t border-hairline pt-4 first:border-t-0 first:pt-0">
        <p className="u-strong">{title}</p>
        {action}
      </div>
      {hint ? <p className="u-micro mt-1 text-muted">{hint}</p> : null}
      <div className="mt-3">{children}</div>
    </section>
  );
}

/** Chip de selección (talla, superficie, vista…) — estilo catálogo. */
export function Chip({
  label,
  pressed,
  onClick,
  className = "",
  title,
  disabled,
}: {
  label: string;
  pressed: boolean;
  onClick: () => void;
  className?: string;
  title?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-pressed={pressed}
      onClick={onClick}
      disabled={disabled}
      className={`u-label min-h-11 border px-4 py-3 transition-colors ${
        pressed ? "border-ink bg-ink text-canvas" : "border-hairline text-ink hover:border-ink"
      } ${disabled ? "cursor-not-allowed opacity-40" : ""} ${className}`}
    >
      {label}
    </button>
  );
}

/** Botón de icono cuadrado 44px (accesible, con tooltip). */
export function IconButton({
  label,
  onClick,
  children,
  disabled,
  pressed,
  tone = "default",
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
  pressed?: boolean;
  tone?: "default" | "danger";
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
      disabled={disabled}
      className={`grid size-11 place-items-center border transition-colors ${
        pressed
          ? "border-ink bg-ink text-canvas"
          : tone === "danger"
            ? "border-hairline text-ink hover:border-ink"
            : "border-hairline text-ink hover:border-ink disabled:cursor-not-allowed disabled:opacity-35"
      }`}
    >
      {children}
    </button>
  );
}

/** Aviso temporal accesible. */
export function StudioToast({
  toast,
}: {
  toast: { kind: "info" | "error"; text: string } | null;
}) {
  if (!toast) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="u-label fixed bottom-6 left-1/2 z-40 -translate-x-1/2 border px-4 py-3 shadow-sm"
      style={{
        background: "var(--canvas)",
        color: "var(--ink)",
        borderColor: toast.kind === "error" ? "#c8102e" : "var(--ink)",
      }}
    >
      {toast.text}
    </div>
  );
}
