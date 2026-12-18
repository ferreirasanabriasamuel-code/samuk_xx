/**
 * Logotipo provisional de Ambere.
 * La versión clara incluye sombra; la oscura es plana.
 * Componente separado para conservar intacto el Logo original de Flive Design.
 */
export function AmbereLogo({
  className = "",
  style,
  "aria-hidden": ariaHidden,
}: {
  className?: string;
  style?: React.CSSProperties;
  "aria-hidden"?: boolean | "true" | "false";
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
