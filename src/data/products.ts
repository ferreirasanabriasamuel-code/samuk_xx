/**
 * ─────────────────────────────────────────────────────────────────────
 *  CATÁLOGO — LOS DISEÑOS DE LAS CAMISETAS ESTAMPADAS
 *
 *  Cada producto es una carpeta del zip de diseños: 3 fotos reales
 *  (frente, espalda y detalle) ya procesadas en public/img/<id>-1|2|3.webp
 *  con su miniatura -t.webp. El talle de la carpeta es el talle real
 *  de esa prenda (camisetas para regalo con el talle puesto).
 *
 *  Las camisetas personalizadas NO figuran como categoría del catálogo:
 *  se gestionan por contacto (WhatsApp, teléfono o correo).
 *
 *  Para añadir un diseño nuevo: sube sus fotos a public/img/ como
 *  <id>-1.webp, <id>-2.webp, <id>-3.webp (+ las -t.webp) y copia aquí
 *  un bloque de producto.
 * ─────────────────────────────────────────────────────────────────────
 */

/** Categorías del catálogo. Añade o renombra las que necesites. */
export type CategoryId = "kids" | "basica" | "oversize" | "estampada";

export type Product = {
  /** Referencia interna, se muestra como código. */
  id: string;
  /** Nombre visible de la ficha. */
  name: string;
  category: CategoryId;
  /** Precio en guaraníes paraguayos, formateado a mano ("Gs. 65.000"). */
  price: string;
  /** Tallas disponibles. */
  sizes: string[];
  /**
   * Foto principal de la tarjeta del catálogo (public/img/, webp
   * procesado). También es la primera vista de la galería de la ficha.
   */
  image: string;
  /**
   * Vistas de la galería de la ficha: cada producto tiene las suyas
   * (foto 1 = frente, foto 2 = espalda o segundo plano, foto 3 = detalle
   * del estampado). Las miniaturas usan la versión -t.webp.
   */
  views: { label: string; image: string; detail?: boolean }[];
  /**
   * Características de la ficha: pares etiqueta→valor en líneas
   * individuales, sin viñetas. Solo datos reales de la referencia.
   */
  features: { label: string; value: string }[];
};

/** Chips de filtro. "todas" muestra el catálogo completo. */
export const categories: { id: CategoryId | "todas"; label: string }[] = [
  { id: "todas", label: "Todos" },
  { id: "estampada", label: "Estampadas" },
  { id: "kids", label: "Kids" },
  { id: "basica", label: "Básicas" },
  { id: "oversize", label: "Oversize" },
];

/** Prefijo del sitio cuando se publica bajo /<repo> (GitHub Pages).
 *  El workflow de deploy compila con NEXT_PUBLIC_BASE_PATH=/samuk_xx;
 *  en local y en el preview queda vacío. Las rutas de las fotos se
 *  arman con este prefijo para que existan en ambos entornos. */
const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Ruta pública de una foto: base + /img/<archivo>. */
function img(file: string) {
  return `${base}/img/${file}`;
}

/** Un bloque de producto a partir de sus 3 fotos en public/img/. */
function diseño(
  id: string,
  name: string,
  price: string,
  talle: string,
  descripción: string,
  detalle: string,
): Product {
  return {
    id,
    name,
    category: "estampada",
    price,
    sizes: [talle],
    image: img(`${id}-1.webp`),
    views: [
      { label: "Frente", image: img(`${id}-1.webp`) },
      { label: "Espalda", image: img(`${id}-2.webp`) },
      { label: "Detalle del estampado", image: img(`${id}-3.webp`), detail: true },
    ],
    features: [
      { label: "Diseño", value: descripción },
      { label: "Talle", value: talle },
      { label: "Confección", value: "Camiseta de algodón, cuello redondo" },
      { label: "Estampado", value: detalle },
      { label: "Personalización", value: "Este diseño también va en el talle que quieras" },
    ],
  };
}

export const products: Product[] = [
  diseño("fn-m", "Feliz Navidad", "Gs. 50.000", "M",
    "Letrero «¡Feliz Navidad» en verde y rojo con ramas y esferas",
    "Dtf de alta definición, colores plenos"),
  diseño("fn-pn", "Feliz Navidad Papá Noel", "Gs. 50.000", "P",
    "Papá Noel con bastón de caramelo y regalos, «Feliz Navidad!!»",
    "Dtf de alta definición, colores plenos"),
  diseño("paw", "Paw Patrol Chase", "Gs. 25.000", "8",
    "Chase con los cachorros de Paw Patrol sobre salpicaduras",
    "Dtf de alta definición, colores plenos"),
  diseño("oso", "Oso Verde Musgo", "Gs. 25.000", "8",
    "Oso con gorra y look urbano, cadenas doradas",
    "Dtf de alta definición, colores plenos"),
  diseño("sonic", "Sonic Negro", "Gs. 25.000", "6",
    "Sonic en pose de acción sobre negro",
    "Dtf de alta definición, colores plenos"),
  diseño("unicornio", "Unicornio Rosado", "Gs. 30.000", "10",
    "Unicornio bebé con crin arcoíris en tonos pastel",
    "Dtf de alta definición, colores pastel"),
  diseño("pata", "Pata Multicolor", "Gs. 25.000", "8",
    "Muñeca LOL con lentes y moño entre salpicaduras de pintura",
    "Dtf de alta definición, colores acuarela"),
  diseño("minnie", "Minnie Abeja", "Gs. 25.000", "6",
    "Minnie vestida de abeja entre girasoles",
    "Dtf de alta definición, colores plenos"),
  diseño("spider", "Spiderman", "Gs. 25.000", "8",
    "Busto de Spiderman con efecto de pintura chorreada",
    "Dtf de alta definición, colores plenos"),
];
