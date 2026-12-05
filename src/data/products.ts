/**
 * ─────────────────────────────────────────────────────────────────────
 *  CATÁLOGO — DATOS DE EJEMPLO
 *
 *  Estas 8 referencias son MUESTRAS para ver la estructura funcionando.
 *  Sustitúyelas por tus productos reales: la cuadrícula crece sola
 *  (2 por fila en móvil, 3 en escritorio).
 *
 *  Cada producto dibuja una camiseta placeholder con el `tone` indicado.
 *  Cuando tengas fotos reales, sustituye el placeholder del componente
 *  por tu imagen — está marcado con un comentario en
 *  src/components/sections/Catalog.tsx
 * ─────────────────────────────────────────────────────────────────────
 */

/** Categorías del catálogo. Añade o renombra las que necesites. */
export type CategoryId = "basica" | "oversize" | "estampada" | "personalizada";

export type Product = {
  /** Referencia interna, se muestra como código. */
  id: string;
  /** Nombre visible de la ficha. */
  name: string;
  category: CategoryId;
  /** Precio formateado a mano ("€ 19,00"). */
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
  { id: "basica", label: "Básicas" },
  { id: "oversize", label: "Oversize" },
  { id: "estampada", label: "Estampadas" },
  { id: "personalizada", label: "Personalizadas" },
];

export const products: Product[] = [
  { id: "001", name: "Básica — blanca", category: "basica", price: "€ 19,00", sizes: ["S", "M", "L", "XL"], tone: "blanca" },
  { id: "002", name: "Básica — negra", category: "basica", price: "€ 19,00", sizes: ["S", "M", "L", "XL"], tone: "negra" },
  { id: "003", name: "Oversize — blanca", category: "oversize", price: "€ 24,00", sizes: ["M", "L", "XL"], tone: "blanca" },
  { id: "004", name: "Oversize — negra", category: "oversize", price: "€ 24,00", sizes: ["M", "L", "XL"], tone: "negra" },
  { id: "005", name: "Estampada — trazo", category: "estampada", price: "€ 29,00", sizes: ["S", "M", "L", "XL"], tone: "trazo", print: true },
  { id: "006", name: "Estampada — blanca", category: "estampada", price: "€ 29,00", sizes: ["S", "M", "L"], tone: "blanca", print: true },
  { id: "007", name: "Personalizada — base", category: "personalizada", price: "€ 34,00", sizes: ["S", "M", "L", "XL"], tone: "trazo" },
  { id: "008", name: "Personalizada — base negra", category: "personalizada", price: "€ 34,00", sizes: ["M", "L", "XL"], tone: "negra" },
  { id: "009", name: "Personalizada — oversize", category: "personalizada", price: "€ 36,00", sizes: ["L", "XL", "XXL"], tone: "blanca" },
];
