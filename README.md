# Tienda — Camisetas personalizadas

Estructura web minimalista en blanco y negro para el catálogo de una marca
de camisetas personalizadas. Modo claro/oscuro, una sola página, todo listo
para rellenar con la marca y los productos reales.

- **Stack**: Next.js 16 + TypeScript + Tailwind CSS 4 (exportación estática)
- **Estética**: blanco y negro estricto, mayúsculas, esquinas rectas, tipografía
  Archivo + acento caligráfico (Ms Madi de Google Fonts, sustituible por
  Brittany Signature — ver abajo «Tipografías»)
- **Publicación**: lista para GitHub Pages mediante GitHub Actions

---

## 1. Dónde se edita cada cosa (mapa de archivos)

```
├── .github/workflows/deploy.yml   → publicación automática en GitHub Pages
├── DESIGN.md                      → sistema de diseño del sitio (tokens y reglas)
├── src/
│   ├── config/
│   │   └── site.ts                → ★ NOMBRE DE LA MARCA y todo el copy
│   ├── data/
│   │   └── products.ts            → ★ CATÁLOGO: productos, precios, tallas
│   ├── app/
│   │   ├── globals.css            → colores del tema claro/oscuro y estilos base
│   │   ├── layout.tsx             → fuente, metadatos, script anti-flash del tema
│   │   ├── page.tsx               → ensamblaje de las secciones
│   │   └── icon.svg               → favicon (cuadrado negro con T blanca)
│   └── components/
│       ├── layout/
│       │   ├── Header.tsx         → cabecera: menú + marca al centro + utilidades
│       │   ├── ThemeToggle.tsx    → botón claro/oscuro
│       │   ├── Footer.tsx         → pie con columnas y marca en grande
│       │   └── WhatsAppButton.tsx → botón flotante de WhatsApp (abajo a la derecha)
│       ├── sections/
│       │   ├── Hero.tsx           → primera pantalla con la marca gigante
│       │   ├── Marquee.tsx        → cinta de texto en movimiento
│       │   ├── Catalog.tsx        → cuadrícula + filtros de categoría
│       │   ├── Customization.tsx  → los 3 pasos de personalización
│       │   ├── Manifesto.tsx      → frase grande invertida
│       │   └── Contact.tsx        → contacto + newsletter
│       └── ui/
│           ├── Tshirt.tsx         → placeholder de camiseta (hasta que haya fotos)
│           └── icons.tsx          → iconos de línea (sol, luna, bolsa, menú…)
```

## 2. Tipografías

- **Archivo** (base): grotesca editorial, se carga vía `next/font` en
  `src/app/layout.tsx`.
- **Acento caligráfico** (`u-script` en `globals.css`): la ceja del hero
  («Catálogo de Referencia»), el título «Personalización», las frases alternas
  de la cinta y el «tuyo» del manifiesto. Hoy usa **Ms Madi** (Google Fonts,
  libre incluso para uso comercial).
- **Brittany Signature**: es de pago para uso comercial (licencia «personal
  use» en su versión gratuita), así que no viene incluida. Si compras la
  licencia: sube los `.woff2` a `public/fonts/`, añade un `@font-face`
  `font-family: "Brittany Signature"` en `globals.css` apuntando a ellos
  (o pídeme y lo hago) y el acento pasará a usarla automáticamente en todo
  el sitio — la pila ya la mira por delante de Ms Madi.

## 3. Poner el nombre de la marca (1 minuto)

Abre `src/config/site.ts` y cambia:

```ts
brandName: "TU MARCA",   // ← aquí
```

Se propaga solo a la cabecera, al hero gigante, al pie de página y al título
de la pestaña del navegador. Ese archivo también contiene todos los textos
del sitio (hero, pasos, manifiesto, contacto) comentados en español.

## 4. Añadir productos

Edita `src/data/products.ts`. Cada producto es un objeto:

```ts
{ id: "010", name: "Básica — gris jaspeado", category: "basica",
  price: "Gs. 65.000", sizes: ["P", "M", "L", "XL", "XXL", "XXXL"], tone: "blanca" }
```

Los precios van en **guaraníes paraguayos** (formato manual `Gs. NN.NNN`).
La cuadrícula crece sola (2 por fila en móvil, 3 en escritorio) y los
filtros se generan desde `categories` (Kids · Básicas · Oversize · Estampadas;
la camiseta personalizada se gestiona por contacto, no como categoría).

### Fotos reales

Cuando tengas las fotos: ponlas en `public/products/` y en
`src/components/sections/Catalog.tsx` sustituye el `<Tshirt … />` por:

```tsx
<img src={`/products/${p.id}.jpg`} alt={p.name} className="h-full w-full object-cover" />
```

(hay un comentario en el código señalando el punto exacto).

## 5. Colores del tema

Todo el dualismo claro/oscuro vive al inicio de `src/app/globals.css`:

| Token    | Claro     | Oscuro    | Uso                          |
| -------- | --------- | --------- | ---------------------------- |
| canvas   | #ffffff   | #000000   | fondo de página              |
| ink      | #000000   | #ffffff   | texto, botones, líneas       |
| packshot | #f4f4f2   | #131313   | azulejo de cada producto     |
| muted    | #6f6f6f   | #a3a3a3   | texto secundario             |
| hairline | #e4e4e2   | #232323   | líneas finas                 |

Regla de oro del diseño: **no añadir ningún color más**. Ver `DESIGN.md`.

## 6. Desarrollo en local

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # genera la web estática en out/
```

## 7. Publicar en GitHub Pages

El workflow `.github/workflows/deploy.yml` construye y publica el sitio
automáticamente en cada push a `main`.

Activación (una sola vez):

1. En el repositorio: **Settings → Pages**
2. En *Build and deployment → Source*, elige **GitHub Actions**
3. Haz un push (o re-ejecuta el workflow) y en ~1 minuto la web estará en
   `https://<tu-usuario>.github.io/tienda-camisetas/`

El `basePath` se calcula solo según el nombre del repositorio; si el repo
se llama `<usuario>.github.io` (raíz del dominio) también funciona sin cambios.

## 8. Pendientes marcados en el código (huecos reservados)

- Carrito: botón decorativo con contador 0 en el header (`Header.tsx`)
- Newsletter: formulario visual, sin envío real (`Contact.tsx` — `TODO`)
- Enlaces de Ayuda/Legal del pie: apuntan a `#` hasta que existan páginas
- Fichas de producto: las tarjetas del catálogo no enlazan todavía
  (`Catalog.tsx` — comentario «FUTURO»)

---

Licencia del código: tuya. Diseño de referencia: documentos DESIGN.md
de Saint Laurent / Nike (colección awesome-design-md) y skill "taste".
