/**
 * Marquesina: la frase del estudio desfilando entre dos líneas finas.
 * Se pausa al pasar el cursor; se detiene por completo si el sistema
 * pide movimiento reducido.
 */

const PHRASE = "Camisetas personalizadas · Hechas por encargo · Tu diseño · Nuestra base · ";

export function Marquee() {
  return (
    <section className="marquee border-y border-hairline py-3" aria-label="Lema de la marca">
      <div className="marquee-track">
        {/* Dos copias idénticas para el bucle continuo; la segunda es decorativa */}
        <p className="u-label flex shrink-0 items-center whitespace-nowrap" aria-hidden="false">
          {PHRASE.repeat(4)}
        </p>
        <p className="u-label flex shrink-0 items-center whitespace-nowrap" aria-hidden="true">
          {PHRASE.repeat(4)}
        </p>
      </div>
    </section>
  );
}
