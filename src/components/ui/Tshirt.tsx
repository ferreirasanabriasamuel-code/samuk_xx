/**
 * Camiseta placeholder — el "hueco" donde irá la foto de cada producto.
 *
 * Se dibuja como silueta limpia sobre el azulejo del catálogo.
 * Cuando tengas fotografías reales, sustituye este componente por
 * <img src="..." alt="Nombre del producto" /> dentro de la ficha
 * (src/components/sections/Catalog.tsx).
 *
 * tone:
 *   "blanca" → camiseta blanca (relleno blanco, contorno tinta)
 *   "negra"  → camiseta negra
 *   "trazo"  → solo contorno (aspecto "estructura / boceto")
 * print     → cuadrado de estampado en el pecho
 */

export function Tshirt({
  tone,
  print = false,
  className = "",
}: {
  tone: "blanca" | "negra" | "trazo";
  print?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 200 240"
      className={`tee tee--${tone} ${className}`}
      aria-hidden="true"
      focusable="false"
    >
      {/* Silueta: hombros, mangas, costados y cuello */}
      <path
        className="tee-body"
        d="M62 18 L30 34 L12 84 L44 98 L44 232 L156 232 L156 98 L188 84 L170 34 L138 18 C132 34 118 46 100 46 C82 46 68 34 62 18 Z"
      />
      {print ? <rect className="tee-mark" x="84" y="112" width="32" height="32" /> : null}
    </svg>
  );
}
