"use client";

/**
 * Conmutador de tema claro/oscuro.
 * Sin estado inicial en el servidor (evita desincronización de hidratación):
 * los iconos se muestran por CSS según la clase .dark del <html>.
 */

import { useEffect, useState } from "react";
import { MoonIcon, SunIcon } from "@/components/ui/icons";

export function ThemeToggle() {
  const [pressed, setPressed] = useState(false);

  // Leer el estado real una vez montado el componente.
  useEffect(() => {
    setPressed(document.documentElement.classList.contains("dark"));
  }, []);

  function toggle() {
    const isDark = document.documentElement.classList.toggle("dark");
    try {
      localStorage.setItem("theme", isDark ? "dark" : "light");
    } catch {
      /* sin almacenamiento: solo cambia esta sesión */
    }
    setPressed(isDark);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Cambiar entre tema claro y oscuro"
      aria-pressed={pressed}
      className="grid size-11 place-items-center border border-hairline transition-colors hover:border-ink"
    >
      {/* CSS: en claro se muestra el sol (pasar a oscuro) y viceversa */}
      <SunIcon className="hidden dark:block" />
      <MoonIcon className="dark:hidden" />
    </button>
  );
}
