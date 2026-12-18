/**
 * Logotipo completo de Ambere.
 * Se intercambia por CSS según el tema manual (.dark):
 * claro = versión con sombra; oscuro = versión limpia.
 */
export function Logo({
  className = "",
  style,
  "aria-hidden": ariaHidden,
}: {
  className?: string;
  style?: React.CSSProperties;
  "aria-hidden"?: boolean;
}) {
  return (
    <picture
      className={`logo inline-block overflow-visible ${className}`}
      style={style}
      role={ariaHidden ? undefined : "img"}
      aria-label={ariaHidden ? undefined : "Ambere"}
      aria-hidden={ariaHidden}
    >
      <img
        src="/samuk_xx/brand/ambere-light.svg"
        alt=""
        draggable={false}
        className="block h-full w-auto max-w-full object-contain dark:hidden"
      />
      <img
        src="/samuk_xx/brand/ambere-dark.svg"
        alt=""
        draggable={false}
        className="hidden h-full w-auto max-w-full object-contain dark:block"
      />
    </picture>
  );
}
