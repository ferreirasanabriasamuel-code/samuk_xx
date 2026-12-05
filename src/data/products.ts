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
  { id: "001", name: "Kids — blanca", category: "kids", price: "Gs. 55.000", sizes: ["6", "8", "10", "12", "14", "16"], tone: "blanca" },
  { id: "002", name: "Kids — negra", category: "kids", price: "Gs. 55.000", sizes: ["6", "8", "10", "12", "14", "16"], tone: "negra" },
  // Básicas — de la P a la XXXL
  { id: "003", name: "Básica — blanca", category: "basica", price: "Gs. 65.000", sizes: ["P", "M", "L", "XL", "XXL", "XXXL"], tone: "blanca" },
  { id: "004", name: "Básica — negra", category: "basica", price: "Gs. 65.000", sizes: ["P", "M", "L", "XL", "XXL", "XXXL"], tone: "negra" },
  // Oversize
  { id: "005", name: "Oversize — blanca", category: "oversize", price: "Gs. 85.000", sizes: ["M", "L", "XL", "XXL"], tone: "blanca" },
  { id: "006", name: "Oversize — negra", category: "oversize", price: "Gs. 85.000", sizes: ["M", "L", "XL", "XXL"], tone: "negra" },
  // Estampadas
  { id: "007", name: "Estampada — blanca", category: "estampada", price: "Gs. 95.000", sizes: ["P", "M", "L", "XL", "XXL"], tone: "blanca", print: true },
  { id: "008", name: "Estampada — trazo", category: "estampada", price: "Gs. 95.000", sizes: ["P", "M", "L", "XL", "XXL"], tone: "trazo", print: true },
];
