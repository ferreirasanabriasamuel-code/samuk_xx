# DESIGN.md — Sistema de diseño de la tienda

> Monocromo estricto: blanco y negro, nada más. La jerarquía sale del peso
> tipográfico y de la posición, nunca del color. Inspiración de referencia:
> escapes de moda severa (Saint Laurent, Nike) y el principio de "una
> sección por pantalla".

Este documento describe cómo debe verse y sentirse el sitio. Si un agente
(AI o humano) va a modificarlo, debe respetar estas reglas.

## 1. Tema visual y atmósfera

- Mood: catálogo impreso severo; lujo sin ornamento.
- Dos caras intercambiables: claro (blanco/negro) y oscuro (negro/blanco).
- El color vive únicamente en las fotos de producto (cuando existan).
- Nada de sombras, degradados ni acentos de color. Única excepción de
  esquinas redondeadas: el botón flotante de WhatsApp (cuadrado con
  bordes redondeados, radio 16px).

## 2. Colores y roles

| Token    | Claro   | Oscuro  | Rol                            |
| -------- | ------- | ------- | ------------------------------ |
| canvas   | #ffffff | #000000 | Fondo de página y de formularios |
| ink      | #000000 | #ffffff | Tinta: texto, botones, bordes  |
| packshot | #f4f4f2 | #131313 | Azulejo tras cada producto    |
| muted    | #6f6f6f | #a3a3a3 | Texto secundario / metadatos   |
| hairline | #e4e4e2 | #232323 | Líneas finas divisoras        |

Reglas:

- **Prohibido** introducir un sexto valor de color (ni grises nuevos).
- Los componentes invertidos (banner del manifiesto, botones primarios)
  usan SIEMPRE `bg-ink / text-canvas` — así se invierten solos al cambiar de tema.
- La selección de texto es `ink` sobre `canvas` invertido.

## 3. Tipografía

- Familia base: **Archivo** (grotesca variable) vía next/font.
- Acento caligráfico: **Ms Madi** (script, Google Fonts) — la pila mira
  primero a «Brittany Signature»: si se suben a `public/fonts/` los
  .woff2 con licencia (más su `@font-face`), el acento la usa sola.
- El texto de interfaz va en MAYÚSCULAS, salvo el acento script (siempre
  en caja normal, nunca capitalizado: los script en mayúsculas no se leen).
- La jerarquía sale del tamaño y el peso, no de cambiar de fuente base.

| Clase          | Tamaño                    | Peso | Uso                                     |
| -------------- | ------------------------- | ---- | --------------------------------------- |
| `u-display`    | clamp(4rem, 13vw, 13rem)  | 800  | El nombre de la marca (hero y footer)   |
| `u-statement`  | clamp(2rem, 5.2vw, 4.25rem) | 700 | Frase del manifiesto                   |
| `u-body`       | 15px / 24px               | 400  | Párrafos (sin mayúsculas)              |
| `u-label`      | 11px / 16px · ls 0.08em   | 500  | Navegación, nombres, precios, enlaces  |
| `u-strong`     | 11px / 16px · ls 0.08em   | 700  | Títulos de sección                     |
| `u-strong-title` | 20px / 1.4 · ls 0.14em (complementa a `u-strong`) | 700 | Título grande de sección (catálogo, «Cómo se personaliza») |
| `u-micro`      | 10px / 14px · ls 0.14em   | 500  | Cejas, códigos, tallas, microcopy      |
| `u-script`     | variable                  | 400  | Acento caligráfico: ceja del hero, «Personalización», «tuyo» del manifiesto |

Usos del acento script: la ceja «Catálogo de Referencia» del hero, el
gran título «Personalización» de su sección, las frases alternas de la
cinta y la palabra «tuyo» del manifiesto. Tamaños en cada componente.

## 4. Componentes

- **Botones**: rectángulo plano, radio 0, mayúsculas 11px.
  - Primario: relleno `ink`, texto `canvas`.
  - Fantasma: transparente, borde hairline (al hover, borde ink).
  - Micro-movimiento: `-1px` al hover (paso), `+1px` al pulsar (presión).
  - WhatsApp flotante: cuadrado 56×56 con bordes redondeados (radio 16px),
    esquina inferior derecha, mismo "paso" al hover.
- **Campos de formulario**: sin caja; solo subrayado de 1px en `ink`.
  El foco engrosa el subrayado (sin salto de maquetación).
- **Ficha de producto**: azulejo `packshot` en 4:5, esquinas rectas,
  leyenda centrada debajo (código · categoría, nombre, precio, tallas).
  Al hover la ficha sube 2px y la camiseta escala 1.03 dentro del marco.
- **Navegación**: subrayado que se dibuja de izquierda a derecha (300ms).
- **Marquesina**: cinta de texto entre dos hairlines; alterna frases en
  mayúsculas y frases en el acento script (caja normal, 20px);
  se pausa al pasar el cursor; respeta `prefers-reduced-motion`.
- **Menú móvil**: pantalla completa sobre el canvas; el header permanece
  visible encima (el botón de cierre queda accesible).

## 5. Composición

- Contenedor máx. 1440px, padding lateral clamp(20px, 4vw, 40px):
  **bordes iguales a izquierda y derecha siempre**.
- Una sección por pantalla; respiración generosa (py-24 / py-36).
- Hero: la marca en `u-display` centrada, entrada escalonada una sola
  vez al cargar; tres micro-hechos apilados y centrados bajo una línea fina.
- Catálogo: cuadrícula 3 columnas (2 en móvil), hueco 64px entre columnas.
- Pasos de personalización: tres columnas con numeración grande y
  hairline superior por columna.

## 6. Movimiento

- Entrada del hero una única vez al cargar (280–360ms de retraso escalonado).
- Hovers discretos: pasos de 1–2px, subrayados que se dibujan, zoom 1.03.
- Una sola cinta en movimiento (marquesina).
- **Nunca**: revelado al hacer scroll, parallax, tilt ni carruseles.
- `prefers-reduced-motion`: todo se detiene.

## 7. Prohibiciones

- Ningún color fuera de la tabla de tokens.
- Ninguna sombra ni degradado; esquinas rectas salvo el botón flotante
  de WhatsApp (radio 16px).
- Ninguna leyenda descriptiva bajo las imágenes.
- No mezclar familias tipográficas más allá del acento script definido en §3.
- No engordar la interfaz con kits de UI: los componentes son propios y mínimos.

## 8. Accesibilidad

- Contraste AA garantizado por la paleta binaria.
- Foco visible uniforme: outline 2px `ink` con offset 4px.
- Enlace de salto al contenido como primer foco del tabulado.
- Iconos decorativos con `aria-hidden`; botones con nombre accesible.
