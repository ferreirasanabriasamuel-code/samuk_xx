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
          <span className="u-script inline-block ml-[0.18em] bg-canvas px-[0.3em] pt-[0.2em] pb-[0.72em] text-[1.1em] leading-[1.5] text-ink">
            {site.manifesto.highlight}
          </span>
          <span>. </span>
          {site.manifesto.part2}
        </p>
      </div>
    </section>
  );
}
