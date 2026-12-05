/**
 * Marquesina: el lema del estudio desfilando entre dos líneas finas.
 * Alterna redonda y cursiva (Archivo Italic) para dar ritmo editorial
 * a la cinta. Se pausa al pasar el cursor; se detiene por completo si
 * el sistema pide movimiento reducido.
 */

/** Frases de la cinta — las impares se pintan en cursiva. */
const PHRASES = [
  "Camisetas personalizadas",
  "Hechas por encargo",
  "Desde una unidad",
  "Tu diseño, nuestra base",
];

/** Veces que se repite el grupo de frases dentro de cada copia de la cinta. */
const REPEATS = 4;

function MarqueeCopy({ decorative }: { decorative: boolean }) {
  return (
    <p
      className="u-label flex shrink-0 items-center whitespace-nowrap"
      aria-hidden={decorative}
    >
      {Array.from({ length: REPEATS }).flatMap((_, rep) =>
        PHRASES.map((phrase, i) => (
          <span key={`${rep}-${i}`} className="flex items-center">
            <span className={i % 2 === 1 ? "italic" : undefined}>{phrase}</span>
            <span className="mx-6" aria-hidden="true">
              ·
            </span>
          </span>
        )),
      )}
    </p>
  );
}

export function Marquee() {
  return (
    <section className="marquee border-y border-hairline py-3" aria-label="Lema de la marca">
      <div className="marquee-track">
        {/* Dos copias idénticas para el bucle continuo; la segunda es decorativa */}
        <MarqueeCopy decorative={false} />
        <MarqueeCopy decorative />
      </div>
    </section>
  );
}
