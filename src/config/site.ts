/**
 * ─────────────────────────────────────────────────────────────────────
 *  IDENTIDAD DE LA MARCA Y COPY DEL SITIO
 *
 *  Este es el PRIMER archivo que debes editar cuando decidas el nombre:
 *  cambia `brandName` y se propaga solo al header, al hero, al footer
 *  y al título de la pestaña del navegador. Nada más que tocar.
 * ─────────────────────────────────────────────────────────────────────
 */

export const site = {
  /** Nombre de la marca — PENDIENTE. Cámbialo aquí y aparecerá en todo el sitio. */
  brandName: "TU MARCA",

  /** Frase corta de posicionamiento (hero y meta description). */
  claim: "Camisetas personalizadas, hechas por encargo.",

  /** Sección superior (primera pantalla). */
  hero: {
    eyebrow: "Estudio de camisetas — Catálogo 01",
    primaryCta: "Ver catálogo",
    secondaryCta: "Cómo se personaliza",
    /** Tres micro-líneas de hechos bajo la llamada a la acción. */
    facts: ["Hechas por encargo", "Tiradas desde una unidad", "Tu diseño, nuestra base"],
  },

  /** Sección de personalización (los tres pasos). */
  customization: {
    eyebrow: "Personalización",
    steps: [
      {
        number: "01",
        title: "La base",
        body: "Elige el modelo, la talla y el color de la camiseta sobre la que vas a trabajar.",
      },
      {
        number: "02",
        title: "El diseño",
        body: "Sube tu arte, tu idea o tu logotipo. Lo preparamos a la medida exacta del estampado.",
      },
      {
        number: "03",
        title: "La tirada",
        body: "Producimos desde una sola unidad. Aprueba la prueba y cerramos el pedido.",
      },
    ],
    cta: "Empezar una personalización",
  },

  /** Sección manifiesto — la frase grande invertida. */
  manifesto: {
    part1: "El diseño es",
    highlight: "tuyo",
    part2: "La camiseta, nuestra.",
  },

  /** Sección de contacto y newsletter. */
  contact: {
    eyebrow: "Contacto",
    title: "Hablemos",
    intro: "Para tiradas por encargo, colaboraciones y preguntas de producción.",
    email: "hola@tumarca.example", // ← reemplaza por tu email real
    social: [
      { label: "Instagram", href: "#" }, // ← enlaces de redes pendientes
      { label: "Behance", href: "#" },
      { label: "TikTok", href: "#" },
    ],
    newsletterLabel: "Novedades del catálogo, una vez al mes.",
    newsletterPlaceholder: "TU@EMAIL.COM",
    newsletterCta: "Suscribirme",
  },

  /** Pie de página. */
  footer: {
    note: "Todos los derechos reservados.",
  },
};

export type SiteConfig = typeof site;
