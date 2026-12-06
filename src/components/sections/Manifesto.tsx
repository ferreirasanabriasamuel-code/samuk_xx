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
          <span className="u-script mx-2 inline-block bg-canvas px-4 py-3 text-[1.1em] leading-[1.6] text-ink">
            {site.manifesto.highlight}
          </span>
          . {site.manifesto.part2}
        </p>
      </div>
    </section>
  );
}
