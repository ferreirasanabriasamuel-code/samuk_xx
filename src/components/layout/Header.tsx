"use client";

/**
 * Cabecera: enlaces a la izquierda, LA MARCA al centro, utilidades a la
 * derecha. La marca sale de src/config/site.ts — cuando decidas el nombre,
 * cámbialo ahí y este header se actualiza solo.
 *
 * `nav` permite reutilizar la misma cabecera en páginas que no son la
 * tienda (p. ej. /personalizador, que necesita enlaces absolutos); el
 * comportamiento por defecto queda intacto para la página principal.
 *
 * Estructura pendiente de conectar:
 *   · el botón del carrito (hoy es solo el hueco con contador a 0)
 *   · los enlaces del menú apuntan a secciones de esta misma página
 */

import { useEffect, useState } from "react";
import { site } from "@/config/site";
import { BagIcon, CloseIcon, MenuIcon } from "@/components/ui/icons";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { Logo } from "@/components/ui/Logo";

const NAV = [
  { label: "Catálogo", href: "#catalogo" },
  { label: "Personalización", href: "#personalizacion" },
  { label: "Custom Studio", href: "/personalizador/" },
  { label: "Contacto", href: "#contacto" },
];

export function Header({ nav = NAV }: { nav?: { label: string; href: string }[] }) {
  const [menuOpen, setMenuOpen] = useState(false);

  // Cerrar con Escape y bloquear el scroll del fondo con el menú abierto.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-hairline bg-canvas">
        <div className="wrap grid h-20 grid-cols-[1fr_auto_1fr] items-center">
          {/* Izquierda: navegación */}
          <nav className="hidden items-center gap-1 md:flex" aria-label="Principal">
            {nav.map((item) => (
              <a key={item.href} href={item.href} className="u-label link-draw px-3 py-2">
                {item.label}
              </a>
            ))}
          </nav>

          {/* Botón de menú (solo móvil) */}
          <button
            type="button"
            className="grid size-11 place-items-center md:hidden"
            aria-expanded={menuOpen}
            aria-controls="menu-movil"
            aria-label={menuOpen ? "Cerrar el menú" : "Abrir el menú"}
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? <CloseIcon /> : <MenuIcon />}
          </button>

          {/* Centro: LOCKUP — isotipo a la izquierda + FLIVE DESIGN
              (Signature Brush mayúsculas; isotipo ~100% de las
              mayúsculas, separación 0.32em) */}
          <a href="#inicio" className="flex items-center justify-center gap-[0.32em] px-2">
            <Logo className="h-[20px] w-auto shrink-0" />
            <span className="u-brand text-center text-[22px] leading-none">
              Flive Design
            </span>
          </a>

          {/* Derecha: utilidades */}
          <div className="flex items-center justify-end gap-2">
            {/* HUECO del carrito — conecta aquí tu carrito real */}
            <button
              type="button"
              className="hidden items-center gap-2 border border-hairline px-4 py-[13px] transition-colors hover:border-ink sm:flex"
              aria-label="Carrito — 0 artículos"
            >
              <BagIcon />
              <span className="u-label">0</span>
            </button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Menú móvil a pantalla completa */}
      <div id="menu-movil" className="mobile-menu md:hidden" hidden={!menuOpen}>
        <nav aria-label="Menú móvil" className="flex flex-col gap-2 pt-5">
          {nav.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="border-b border-hairline py-5 text-3xl font-extrabold uppercase tracking-tight"
              onClick={() => setMenuOpen(false)}
            >
              {item.label}
            </a>
          ))}
        </nav>
        <p className="u-micro mt-auto text-muted">{site.claim}</p>
      </div>
    </>
  );
}
