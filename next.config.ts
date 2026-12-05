import type { NextConfig } from "next";

/**
 * Export estático: la página se genera como HTML/CSS/JS puro (carpeta `out/`)
 * y puede vivir en GitHub Pages sin servidor.
 *
 * `NEXT_PUBLIC_BASE_PATH` lo fija el workflow de GitHub Actions cuando el
 * repositorio se llama distinto de `<usuario>.github.io` (GitHub Pages sirve
 * el sitio bajo /<nombre-del-repo>/). En local y en el preview queda vacío.
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH;

const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  trailingSlash: true,
  ...(basePath ? { basePath } : {}),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
