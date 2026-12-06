/**
 * ─────────────────────────────────────────────────────────────────────
 *  CATÁLOGO — DATOS DE EJEMPLO
 *
 *  Estas 8 referencias son MUESTRAS para ver la estructura funcionando
 *  (los precios en guaraníes son orientativos: sustitúyelos por los
 *  tuyos). La cuadrícula crece sola (2 por fila en móvil, 3 en escritorio).
 *
 *  Las camisetas personalizadas NO figuran como categoría del catálogo:
 *  se gestionan por contacto (WhatsApp, teléfono o correo).
 *
 *  Cada producto dibuja una camiseta placeholder con el `tone` indicado.
 *  Cuando tengas fotos reales, sustituye el placeholder del componente
 *  por tu imagen — está marcado con un comentario en
 *  src/components/sections/Catalog.tsx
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
   * Apariencia del placeholder mientras no hay foto:
   *   "blanca"  → camiseta blanca
   *   "negra"   → camiseta negra
   *   "trazo"   → camiseta en línea (contorno)
   */
  tone: "blanca" | "negra" | "trazo";
  /** true → dibuja un cuadrado de estampado en el pecho. */
  print?: boolean;
  /**
   * Vistas de la galería de la ficha: cada producto tiene las suyas.
   * Con fotografías reales, sustituye cada vista por la imagen que
   * le corresponda (el componente de la ficha está preparado).
   */
  views: { label: string; detail?: boolean }[];
  /**
   * Características de la ficha: pares etiqueta→valor en líneas
   * individuales, sin viñetas. Solo datos reales de la referencia.
   */
  features: { label: string; value: string }[];
};

/** Chips de filtro. "todas" muestra el catálogo completo. */
export const categories: { id: CategoryId | "todas"; label: string }[] = [
  { id: "todas", label: "Todos" },
  { id: "kids", label: "Kids" },
  { id: "basica", label: "Básicas" },
  { id: "oversize", label: "Oversize" },
  { id: "estampada", label: "Estampadas" },
];

export const products: Product[] = [
  // Kids — tallas del 6 al 16
  {
    id: "001", name: "Kids blanca", category: "kids", price: "Gs. 55.000",
    sizes: ["6", "8", "10", "12", "14", "16"], tone: "blanca",
    views: [
      { label: "Frente" },
      { label: "Espalda" },
      { label: "Detalle del cuello", detail: true },
    ],
    features: [
      { label: "Color", value: "Blanco" },
      { label: "Modelo", value: "Kids" },
      { label: "Talles", value: "Del 6 al 16" },
      { label: "Personalización", value: "Desde una unidad" },
    ],
  },
  {
    id: "002", name: "Kids negra", category: "kids", price: "Gs. 55.000",
    sizes: ["6", "8", "10", "12", "14", "16"], tone: "negra",
    views: [
      { label: "Frente" },
      { label: "Espalda" },
      { label: "Detalle del cuello", detail: true },
    ],
    features: [
      { label: "Color", value: "Negro" },
      { label: "Modelo", value: "Kids" },
      { label: "Talles", value: "Del 6 al 16" },
      { label: "Personalización", value: "Desde una unidad" },
    ],
  },
  // Básicas — de la P a la XXXL
  {
    id: "003", name: "Básica blanca", category: "basica", price: "Gs. 65.000",
    sizes: ["P", "M", "L", "XL", "XXL", "XXXL"], tone: "blanca",
    views: [
      { label: "Frente" },
      { label: "Espalda" },
      { label: "Detalle del cuello", detail: true },
    ],
    features: [
      { label: "Color", value: "Blanco" },
      { label: "Modelo", value: "Básica" },
      { label: "Talles", value: "De la P a la XXXL" },
      { label: "Personalización", value: "Desde una unidad" },
    ],
  },
  {
    id: "004", name: "Básica negra", category: "basica", price: "Gs. 65.000",
    sizes: ["P", "M", "L", "XL", "XXL", "XXXL"], tone: "negra",
    views: [
      { label: "Frente" },
      { label: "Espalda" },
      { label: "Detalle del cuello", detail: true },
    ],
    features: [
      { label: "Color", value: "Negro" },
      { label: "Modelo", value: "Básica" },
      { label: "Talles", value: "De la P a la XXXL" },
      { label: "Personalización", value: "Desde una unidad" },
    ],
  },
  // Oversize
  {
    id: "005", name: "Oversize blanca", category: "oversize", price: "Gs. 85.000",
    sizes: ["M", "L", "XL", "XXL"], tone: "blanca",
    views: [
      { label: "Frente" },
      { label: "Espalda" },
      { label: "Detalle del cuello", detail: true },
    ],
    features: [
      { label: "Color", value: "Blanco" },
      { label: "Modelo", value: "Oversize" },
      { label: "Talles", value: "De la M a la XXL" },
      { label: "Personalización", value: "Desde una unidad" },
    ],
  },
  {
    id: "006", name: "Oversize negra", category: "oversize", price: "Gs. 85.000",
    sizes: ["M", "L", "XL", "XXL"], tone: "negra",
    views: [
      { label: "Frente" },
      { label: "Espalda" },
      { label: "Detalle del cuello", detail: true },
    ],
    features: [
      { label: "Color", value: "Negro" },
      { label: "Modelo", value: "Oversize" },
      { label: "Talles", value: "De la M a la XXL" },
      { label: "Personalización", value: "Desde una unidad" },
    ],
  },
  // Estampadas
  {
    id: "007", name: "Estampada blanca", category: "estampada", price: "Gs. 95.000",
    sizes: ["P", "M", "L", "XL", "XXL"], tone: "blanca", print: true,
    views: [
      { label: "Frente" },
      { label: "Espalda" },
      { label: "Detalle del estampado", detail: true },
    ],
    features: [
      { label: "Color", value: "Blanco" },
      { label: "Modelo", value: "Estampada" },
      { label: "Talles", value: "De la P a la XXL" },
      { label: "Personalización", value: "Desde una unidad" },
    ],
  },
  {
    id: "008", name: "Estampada trazo", category: "estampada", price: "Gs. 95.000",
    sizes: ["P", "M", "L", "XL", "XXL"], tone: "trazo", print: true,
    views: [
      { label: "Frente" },
      { label: "Espalda" },
      { label: "Detalle del estampado", detail: true },
    ],
    features: [
      { label: "Color", value: "Trazo (boceto)" },
      { label: "Modelo", value: "Estampada" },
      { label: "Talles", value: "De la P a la XXL" },
      { label: "Personalización", value: "Desde una unidad" },
    ],
  },
];
