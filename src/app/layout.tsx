import type { Metadata, Viewport } from "next";
import { Alex_Brush, Archivo, Ms_Madi } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { site } from "@/config/site";

/**
 * Tipografía base del sitio: Archivo (grotesca editorial).
 * Un solo peso variable para todo — la jerarquía sale del tamaño,
 * no de cambiar de fuente.
 *
 * Acento caligráfico: Ms Madi (script, Google Fonts) para la ceja del
 * hero, el título de Personalización, la cinta y el «tuyo» del manifiesto.
 * La pila de fuentes mira primero a «Brittany Signature»: si algún día se
 * suben a public/fonts/ los .woff2 con licencia (y su @font-face), el
 * acento pasará a usarlos automáticamente en todo el sitio.
 *
 * Marca: Signature Brush — la caligrafía de la imagen del diseñador, la
 * del nombre FERREIRA en MAYÚSCULAS. No va por next/font: es un archivo
 * propio (public/fonts/SignatureBrush.woff2) con su @font-face en
 * globals.css. Script monoline condensado (FERREIRA ≈ 3.7em); el
 * isotipo se dimensiona al 100% de su altura. Se usa en el header, en
 * el título gigante del hero y en el pie.
 */
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  style: ["normal", "italic"],
});

const msMadi = Ms_Madi({
  variable: "--font-madi",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

const alexBrush = Alex_Brush({
  variable: "--font-alex-brush",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

export const metadata: Metadata = {
  title: `${site.brandName} — Camisetas personalizadas`,
  description: site.claim,
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

/**
 * Anti-flash del tema: se ejecuta antes del primer pintado.
 * Respetar la preferencia del sistema hasta que el usuario
 * elija manualmente (guardada en localStorage).
 */
const themeInit = `(function(){try{var s=localStorage.getItem("theme");var d=s?"dark":window.matchMedia("(prefers-color-scheme: dark)").matches;var c=document.documentElement.classList;d?c.add("dark"):c.remove("dark");}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="es"
      className={`${archivo.variable} ${msMadi.variable} ${alexBrush.variable} antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-screen flex flex-col bg-canvas text-ink">
        <Script id="theme-init" strategy="beforeInteractive">
          {themeInit}
        </Script>
        {children}
      </body>
    </html>
  );
}
