"use client";

/**
 * Cabecera compartida por la tienda y el Custom Studio.
 * Los enlaces absolutos incorporan el basePath de GitHub Pages para que
 * el menú siga funcionando también desde /personalizador/.
 */

import { useEffect, useState } from "react";
import { site } from "@/config/site";
import { BagIcon, CloseIcon, MenuIcon } from "@/components/ui/icons";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { AmbereMark } from "@/components/ui/AmbereMark";

// En producción GitHub Pages publica este repositorio bajo /samuk_xx.
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "/samuk_xx";
const withBasePath = (href: string) => {
  if (!href.startsWith("/") || href.startsWith("//")) return href;
  // Evita duplicar el prefijo si el enlace ya lo contiene.
  const path = href === BASE_PATH || href.startsWith(`${BASE_PATH}/`) || href.startsWith(`${BASE_PATH}#`)
    ? href.slice(BASE_PATH.length) || "/"
    : href;
  return `${BASE_PATH}${path.startsWith("/") ? path : `/${path}`}`;
};

const NAV = [
  { label: "Catálogo", href: "#catalogo" },
  { label: "Personalización", href: "#personalizacion" },
  { label: "Custom Studio", href: "/personalizador/" },
  { label: "Contacto", href: "#contacto" },
];

export function Header({ nav = NAV }: { nav?: { label: string; href: string }[] }) {
  const [menuOpen, setMenuOpen] = useState(false);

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
          <nav className="hidden items-center gap-1 md:flex" aria-label="Principal">
            {nav.map((item) => (
              <a key={item.href} href={withBasePath(item.href)} className="u-label link-draw px-3 py-2">
                {item.label}
              </a>
            ))}
          </nav>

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

          <a href={withBasePath("/")} className="flex items-center justify-center px-2" aria-label="Ambere, inicio">
            {/* Solo la lagartija: el logo completo queda para la portada */}
            <AmbereMark className="h-[42px] w-auto shrink-0" />
          </a>

          <div className="flex items-center justify-end gap-2">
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

      <div id="menu-movil" className="mobile-menu md:hidden" hidden={!menuOpen}>
        <nav aria-label="Menú móvil" className="flex flex-col gap-2 pt-5">
          {nav.map((item) => (
            <a
              key={item.href}
              href={withBasePath(item.href)}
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
