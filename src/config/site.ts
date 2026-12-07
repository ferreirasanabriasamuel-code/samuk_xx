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
  /** Nombre de la marca — FERREIRA. Se propaga solo al header, al hero,
      al footer y al título de la pestaña del navegador. */
  brandName: "FERREIRA",

  /** Frase corta de posicionamiento (hero y meta description). */
  claim: "Camisetas personalizadas, hechas por encargo",

  /** Sección superior (primera pantalla). */
  hero: {
    /** Ceja del hero — se pinta en el acento caligráfico del sitio
        (Ms Madi / Brittany Signature, ver globals.css .u-script). */
    eyebrow: "Catálogo de Referencia",
    primaryCta: "Ver catálogo",
    secondaryCta: "Cómo se personaliza",
    /** Tres micro-líneas de hechos bajo la llamada a la acción. */
    facts: ["Hechas por encargo", "Desde una unidad", "Tu diseño, nuestra base"],
  },

  /** Sección de personalización (los tres pasos). */
  customization: {
    eyebrow: "Personalización",
    steps: [
      {
        number: "01",
        title: "La base",
        body: "Elige el modelo, la talla y el color de la camiseta sobre la que vas a querer personalizar.",
      },
      {
        number: "02",
        title: "El diseño",
        body: "Haznos saber tu idea o diseño. Lo preparamos a la medida exacta del estampado.",
      },
      {
        number: "03",
        title: "Producción",
        body: "Producimos desde una unidad. Aprueba el pedido y empezamos la producción.",
      },
    ],
    cta: "Empezar una personalización",
  },

  /** Sección manifiesto — la frase grande invertida. */
  manifesto: {
    part1: "El diseño es",
    highlight: "tuyo", // va en el acento script dentro del marco invertido
    part2: "La camiseta, nuestra.",
  },

  /** Sección de contacto y newsletter. */
  contact: {
    eyebrow: "Contacto",
    title: "Hablemos",
    intro: "Para pedidos desde una unidad, personalizaciones y consultas: estamos a su disposición.",
    email: "tumarca@gmail.com",
    /** Teléfono visible y enlace de llamada directa. */
    phone: "+595 991 458 776",
    phoneHref: "tel:+595991458776",
    /** Chat directo de WhatsApp — botón flotante y enlace en redes. */
    whatsapp: {
      number: "+595 991 458 776",
      href: "https://wa.me/595991458776?text=Hola%2C%20quiero%20consultar%20por%20una%20camiseta",
    },
    social: [
      { label: "Instagram", href: "#" }, // ← enlace pendiente
      { label: "TikTok", href: "#" }, // ← enlace pendiente
      { label: "WhatsApp", href: "https://wa.me/595991458776" },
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
