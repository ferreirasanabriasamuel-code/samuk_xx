/**
 * MANIFIESTO — la frase grande sobre banda invertida:
 * negro sobre blanco en claro, blanco sobre negro en oscuro.
 * Una sola palabra queda enmarcada en el color contrario.
 */

import { site } from "@/config/site";

export function Manifesto() {
  return (
    <section className="bg-ink text-canvas" aria-label="Manifiesto">
      <div className="wrap py-24 text-center md:py-36">
        <p className="u-statement">
          {site.manifesto.part1}{" "}
          <span className="u-script mx-1 inline-block bg-canvas px-2 py-0.5 text-[1.15em] leading-none text-ink">
            {site.manifesto.highlight}
          </span>
          . {site.manifesto.part2}
        </p>
      </div>
    </section>
  );
}
