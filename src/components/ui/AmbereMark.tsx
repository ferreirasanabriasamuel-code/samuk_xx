/**
 * Lagartija de Ambere — isotipo suelto, SIN el texto «Ambere».
 *
 * Es la marca para el resto de la aplicación (header, pie, cabeceras
 * internas…): PNG ORIGINALES de la marca, sin redibujar ni vectorizar
 * (originales intactos en public/brand/originales/). El logotipo
 * completo (con texto) queda reservado para la portada — ver
 * AmbereLogo.
 *
 * - Tema claro: ambere-lagartija-claro.png (verde #90E353 con sombra).
 * - Tema oscuro: ambere-lagartija-oscuro.png (verde plano).
 *
 * El cambio de archivo es automático con la clase .dark del tema. La
 * etiqueta accesible vive en el <img> visible (el oculto está fuera
 * del árbol de accesibilidad por display:none).
 */
const BRAND_BASE = process.env.NEXT_PUBLIC_BASE_PATH || "/samuk_xx";

export function AmbereMark({
  className = "",
  style,
  "aria-hidden": ariaHidden,
}: {
  className?: string;
  style?: React.CSSProperties;
  "aria-hidden"?: boolean | "true" | "false";
}) {
  const alt = ariaHidden ? "" : "Ambere";
  return (
    <picture className={`logo inline-block overflow-visible ${className}`} style={style}>
      {/* 787×438 — lagartija, modo claro */}
      <img
        src={`${BRAND_BASE}/brand/ambere-lagartija-claro.png`}
        alt={alt}
        aria-hidden={ariaHidden}
        width={787}
        height={438}
        draggable={false}
        decoding="async"
        className="block h-full w-auto max-w-full object-contain dark:hidden"
      />
      {/* 780×433 — lagartija, modo oscuro */}
      <img
        src={`${BRAND_BASE}/brand/ambere-lagartija-oscuro.png`}
        alt={alt}
        aria-hidden={ariaHidden}
        width={780}
        height={433}
        draggable={false}
        decoding="async"
        className="hidden h-full w-auto max-w-full object-contain dark:block"
      />
    </picture>
  );
}
