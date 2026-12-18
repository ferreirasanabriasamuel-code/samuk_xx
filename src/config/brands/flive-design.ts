/**
 * Identidad histórica de Flive Design, conservada para reactivarla más adelante.
 * No es la configuración activa de la tienda mientras Ambere sea la marca provisional.
 */
/**
 * Identidad de marca y contenido del sitio.
 */

export const fliveDesignSite = {
  brandName: "Flive Design",
  claim: "Camisetas personalizadas, hechas por encargo",
  hero: {
    eyebrow: "Catálogo de Referencia",
    primaryCta: "Ver catálogo",
    secondaryCta: "Cómo se personaliza",
    facts: ["Hechas por encargo", "Desde una unidad", "Tu diseño, nuestra base"],
  },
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
    cta: "Empezar a personalizar",
  },
  manifesto: {
    part1: "El diseño es",
    highlight: "tuyo",
    part2: "La camiseta, nuestra.",
  },
  contact: {
    eyebrow: "Contacto",
    title: "Hablemos",
    intro: "Para pedidos desde una unidad, personalizaciones y consultas: estamos a su disposición.",
    email: "ferreiradesignredes@gmail.com",
    phone: "+595 991 458 776",
    phoneHref: "tel:+595991458776",
    whatsapp: {
      number: "+595 991 458 776",
      href: "https://wa.me/595991458776?text=Hola%2C%20quiero%20consultar%20por%20una%20camiseta",
    },
    secondaryWhatsapp: {
      number: "+595 981 529 595",
      href: "https://wa.me/595981529595",
    },
    social: [
      { label: "Facebook", href: "https://www.facebook.com/share/1TUcSuVzhD/" },
      { label: "Instagram", href: "https://www.instagram.com/flivedesign?lqvp=d3R2ano3MnJsd2kx" },
      { label: "WhatsApp principal", href: "https://wa.me/595991458776" },
      { label: "WhatsApp secundario", href: "https://wa.me/595981529595" },
    ],
    newsletterLabel: "Novedades del catálogo, una vez al mes.",
    newsletterPlaceholder: "TU@EMAIL.COM",
    newsletterCta: "Suscribirme",
  },
  footer: {
    note: "Todos los derechos reservados.",
  },
};

export type FliveDesignSiteConfig = typeof fliveDesignSite;
