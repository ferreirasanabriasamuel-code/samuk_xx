<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Este proyecto

Tienda minimalista de camisetas personalizadas: blanco/negro estricto,
modo claro/oscuro por clase `.dark`, exportación estática para GitHub Pages.

Antes de tocar nada, leer `README.md` (qué se edita y dónde) y `DESIGN.md`
(sistema de diseño y prohibiciones — p. ej. ningún color fuera de los tokens).

Lugares donde vive el contenido:

- `src/config/site.ts` — nombre de la marca y todo el copy
- `src/data/products.ts` — catálogo (datos de ejemplo a sustituir)
- `src/app/globals.css` — tokens del tema claro/oscuro y componentes base

Reglas del proyecto:

- No introducir librerías de UI: los componentes son propios y mínimos.
- Respetar `prefers-reduced-motion` en cualquier animación nueva.
- Todo texto de interfaz en mayúsculas y en español.
- El `basePath` para GitHub Pages se fija por `NEXT_PUBLIC_BASE_PATH`
  desde el workflow; no endurecer rutas absolutas en los componentes.
