"use client";

/**
 * PRESENTACIÓN DEL ESTUDIO — la pantalla previa al editor.
 *
 * Misma cadencia del hero de la tienda: ceja caligráfica, título con
 * isotipo, cuerpo u-body, botón btn-primary y tres micro-hechos bajo
 * una línea fina. Nada nuevo inventado: tokens y clases de FERREIRA.
 *
 * El botón EMPEZAR A PERSONALIZAR activa el editor (store.setStarted);
 * si hay trabajo recuperado del borrador, se avisa aquí mismo y el
 * botón ofrece continuar con ese trabajo intacto.
 */

import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { site } from "@/config/site";
import { useStudio } from "@/lib/customizer/store";

export function StudioIntro({ onStart }: { onStart: () => void }): React.JSX.Element {
  const hasDraft = useStudio((s) => s.designs.length > 0);

  return (
    <section
      id="inicio"
      aria-label="Presentación del Custom Studio"
      className="wrap flex min-h-[86vh] flex-col pt-24 pb-10"
    >
      <div className="my-auto text-center">
        <p
          className="u-script enter text-[clamp(1.5rem,3vw,2rem)] leading-[1.1] text-muted"
          style={{ animationDelay: "0ms" }}
        >
          Custom Studio
        </p>

        <h1
          className="enter mt-6 flex items-center justify-center gap-[0.32em]"
          style={{ animationDelay: "90ms" }}
        >
          <Logo
            className="w-auto shrink-0"
            style={{ height: "clamp(2.9rem,9.1vw,9.1rem)" }}
            aria-hidden="true"
          />
          <span className="u-display">Diseñá tu {site.brandName}</span>
        </h1>

        <p
          className="u-body mx-auto mt-8 max-w-md enter text-muted"
          style={{ animationDelay: "180ms" }}
        >
          Subí tus diseños PNG y colocálos en el frente, la espalda o las
          mangas. El editor 2D y la prenda 3D se mueven juntos: lo que ves es
          lo que se estampa.
        </p>

        <div
          className="mt-10 flex flex-col items-center justify-center gap-3 enter sm:flex-row sm:gap-4"
          style={{ animationDelay: "270ms" }}
        >
          <button type="button" onClick={onStart} className="btn btn-primary w-full sm:w-auto">
            Empezar a personalizar
          </button>
          {hasDraft ? (
            <p className="u-micro text-muted">Tenés un diseño guardado — al entrar lo vas a ver en la mesa.</p>
          ) : (
            <Link href="/#catalogo" className="btn btn-ghost w-full sm:w-auto">
              Ver el catálogo
            </Link>
          )}
        </div>
      </div>

      <ul
        className="mt-16 flex flex-col items-center justify-center gap-3 border-t border-hairline pt-5 enter max-sm:pb-2"
        style={{ animationDelay: "360ms" }}
      >
        {[
          "Modelo, talle y color a tu gusto",
          "Tus PNG, libres o en zonas guiadas",
          "Prenda 3D con tus diseños puestos",
        ].map((fact) => (
          <li key={fact} className="u-micro u-micro--lg text-center text-muted">
            {fact}
          </li>
        ))}
      </ul>
    </section>
  );
}
