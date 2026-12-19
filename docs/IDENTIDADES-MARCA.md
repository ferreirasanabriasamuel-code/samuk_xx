# Identidades de marca

## Identidad activa temporal: Ambere

Mientras la marca principal se mantiene reservada (en proceso de registro),
la tienda utiliza **Ambere** como identidad provisional. Ambere es la única
identidad visible en la aplicación.

### Recursos gráficos

Los cuatro PNG de marca se conservan sin redibujar, vectorizar ni convertir a SVG. Los nombres históricos de los dos pares de archivos de uso quedaron intercambiados respecto de su contenido: por eso los componentes apuntan deliberadamente a los archivos según su contenido real. Los originales sin tocar quedan en `public/brand/originales/`.

| Archivo (uso) | Original (byte a byte) | Contenido | Tema |
| --- | --- | --- | --- |
| `public/brand/ambere-logo-claro.png` (279×416) | `originales/ambere-lagartija-claro-original.png` | Lagartija sola | Claro (verde con sombra) |
| `public/brand/ambere-logo-oscuro.png` (278×417) | `originales/ambere-lagartija-oscuro-original.png` | Lagartija sola | Oscuro (verde plano) |
| `public/brand/ambere-lagartija-claro.png` (787×438) | `originales/ambere-logo-completo-claro.png` | Logotipo completo: lagartija + «Ambere» | Claro (verde con sombra) |
| `public/brand/ambere-lagartija-oscuro.png` (780×433) | `originales/ambere-logo-completo-oscuro.png` | Logotipo completo: lagartija + «Ambere» | Oscuro (verde plano) |

Identidad de la marca:

- **Nombre**: Ambere
- **Color principal**: `#90E353` (verde de la lagartija y del texto cursivo)
- **Tipografía del logotipo**: Better Together Script — va incrustada en los
  PNG del logotipo completo; no se redibuja el texto con otra fuente.

### Distribución (regla de la marca)

- **Logotipo completo (lagartija + texto)** — ÚNICAMENTE en la zona central /
  portada principal (`Hero`). Componente: `src/components/ui/AmbereLogo.tsx`.
- **Lagartija sola (sin texto)** — el resto de la aplicación: cabecera
  (`Header`), cierre del pie (`Footer`), título del Custom Studio
  (`CustomizerLayout`), favicon (`src/app/icon.png`) y lámina de presentación
  (`src/lib/customizer/presentation.ts`). Componente:
  `src/components/ui/AmbereMark.tsx`.

### Temas claro/oscuro

Ambos componentes muestran la variante clara u oscura automáticamente según
la clase `.dark` del tema del sitio (`<html>`): dos `<img>` dentro de un
`<picture>`, una con `dark:hidden` y otra con `dark:block`. Los PNG conservan
su transparencia original; no llevan fondo propio ni bordes añadidos.

## Identidad histórica: Flive Design

Flive Design **no se elimina**. Sus recursos y configuración quedan apartados
para reactivarlos en el futuro; el detalle completo está en
`docs/brand-archive/flive-design/README.md` (incluye el favicon original y el
paso a paso para restaurarla).
