/**
 * Primera pantalla: la marca en tamaño gigante.
 * El nombre sale de site.brandName — es EL hueco reservado para la marca.
 * Entra una sola vez al cargar (animación .enter escalonada).
 */

import { site } from "@/config/site";

export function Hero() {
  return (
    <section id="inicio" className="wrap flex min-h-[92vh] flex-col pt-24 pb-10 md:pb-14">
      <div className="my-auto text-center">
        {/* Ceja en acento caligráfico (Ms Madi / Brittany Signature) */}
        <p
          className="u-script enter text-[clamp(1.5rem,3vw,2rem)] leading-[1.1] text-muted"
          style={{ animationDelay: "0ms" }}
        >
          {site.hero.eyebrow}
        </p>

        {/* EL NOMBRE DE LA MARCA — espacio reservado */}
        <h1 className="u-display mt-8 enter" style={{ animationDelay: "90ms" }}>
          {site.brandName}
        </h1>

        <p className="u-body mx-auto mt-8 max-w-md enter" style={{ animationDelay: "180ms" }}>
          {site.claim}
        </p>

        <div
          className="mt-10 flex flex-col items-center justify-center gap-3 enter sm:flex-row sm:gap-4"
          style={{ animationDelay: "270ms" }}
        >
          <a href="#catalogo" className="btn btn-primary w-full sm:w-auto">
            {site.hero.primaryCta}
          </a>
          <a href="#personalizacion" className="btn btn-ghost w-full sm:w-auto">
            {site.hero.secondaryCta}
          </a>
        </div>
      </div>

      {/* Tres micro-hechos pegados al fondo de la primera pantalla,
         bajo una línea fina: tipografía original (u-micro) solo un
         poco más grande (14px). El bloque superior queda centrado en
         el espacio que queda por encima (my-auto en el contenedor). */}
      <ul
        className="mt-16 flex flex-col items-center justify-center gap-3 border-t border-hairline pt-5 enter max-sm:pb-2"
        style={{ animationDelay: "360ms" }}
      >
        {site.hero.facts.map((fact) => (
          <li key={fact} className="u-micro u-micro--lg text-center text-muted">
            {fact}
          </li>
        ))}
      </ul>
    </section>
  );
}
