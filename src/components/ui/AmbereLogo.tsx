/**
 * Logotipo COMPLETO de Ambere: lagartija + texto «Ambere».
 *
 * Son los PNG ORIGINALES de la marca, sin redibujar ni vectorizar
 * (originales intactos en public/brand/originales/). Se usa ÚNICAMENTE
 * en la zona central / portada principal: el resto de la aplicación
 * lleva solo la lagartija (ver AmbereMark).
 *
 * - Tema claro: ambere-logo-claro.png (verde #90E353 con sombra, para
 *   fondos claros).
 * - Tema oscuro: ambere-logo-oscuro.png (verde plano, para fondos
 *   oscuros).
 *
 * El cambio de archivo es automático con la clase .dark del tema. La
 * etiqueta accesible vive en el <img> visible (el oculto está fuera
 * del árbol de accesibilidad por display:none).
 */
const BRAND_BASE = process.env.NEXT_PUBLIC_BASE_PATH || "/samuk_xx";

export function AmbereLogo({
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
      {/* 787×438 — logotipo completo, modo claro */}
      <img
        src={`${BRAND_BASE}/brand/ambere-lagartija-claro.png`}
        alt={alt}
        aria-hidden={ariaHidden}
        width={279}
        height={416}
        draggable={false}
        decoding="async"
        className="block h-full w-auto max-w-full object-contain dark:hidden"
      />
      {/* 780×433 — logotipo completo, modo oscuro */}
      <img
        src={`${BRAND_BASE}/brand/ambere-lagartija-oscuro.png`}
        alt={alt}
        aria-hidden={ariaHidden}
        width={278}
        height={417}
        draggable={false}
        decoding="async"
        className="hidden h-full w-auto max-w-full object-contain dark:block"
      />
    </picture>
  );
}
