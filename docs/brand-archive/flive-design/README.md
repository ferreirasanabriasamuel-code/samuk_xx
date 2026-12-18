# Archivo histórico — Flive Design

Identidad anterior de la tienda, conservada íntegra para poder restaurarla.
Nada de esto se borra: queda apartado mientras Ambere sea la marca provisional.

## Recursos archivados

| Qué | Dónde | Notas |
| --- | --- | --- |
| Configuración completa del sitio con la marca Flive Design | `src/config/brands/flive-design.ts` | Copia exacta de `site.ts` con `brandName: "Flive Design"` |
| Generador de la lámina de presentación de Flive Design | `src/lib/customizer/brands/flive-presentation.ts` | Versión original de `presentation.ts` (wordmark tipográfico) |
| Componente del isotipo Ferreira (SVG re-vectorizado con potrace) | `src/components/ui/Logo.tsx` | Depende de las clases `.logo .lg-*` de `globals.css` (se conservan) |
| Favicon original (isotipo sobre cuadrado negro) | `docs/brand-archive/flive-design/icon.svg` | Estaba en `src/app/icon.svg` |
| Fuente Flive Display | `public/fonts/FliveDisplay.woff2` | Cargada por el `@font-face "Sprite Graffiti"` de `globals.css` (clases `.u-brand` / `.u-display`, hoy sin uso) |
| Fuente Signature Brush (caligrafía del wordmark FERREIRA) | `public/fonts/SignatureBrush.woff2` | `@font-face` en `globals.css` |

El historial de git conserva además todos los estados intermedios (incluidos
los SVG trazados de Ambere de un intento anterior, retirados por orden de la
marca: los PNG originales no se redibujan ni se convierten a SVG).

## Cómo restaurar Flive Design

1. Copiar `src/config/brands/flive-design.ts` sobre `src/config/site.ts`.
2. Sustituir los componentes de Ambere (`AmbereLogo` / `AmbereMark`) por
   `Logo` en `Hero`, `Header`, `Footer` y `CustomizerLayout`, con sus
   lockups de texto originales (clases `.u-brand` / `.u-display` con
   «Sprite Graffiti» = Flive Display, y Signature Brush).
3. Restaurar el favicon: copiar este `icon.svg` a `src/app/icon.svg` y
   borrar `src/app/icon.png` (el de Ambere).
4. Recuperar la lámina de Flive: reemplazar `presentation.ts` por
   `flive-presentation.ts` (renombrar el export).
5. Revisar metadatos (`layout.tsx`, `personalizador/page.tsx`,
   `producto/[id]/page.tsx`): el nombre de marca sale de `site.brandName`,
   así que el paso 1 ya lo actualiza.
