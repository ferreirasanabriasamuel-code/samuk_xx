/**
 * FERREIRA CUSTOM STUDIO — Tipos del personalizador.
 *
 * Fuente de verdad compartida por el editor 2D, el visor 3D, el
 * compositor de texturas y el sistema de guardado.
 */

/** Prendas disponibles en el estudio. */
export type GarmentId = "classic" | "oversized" | "polo" | "kids";

/** Superficies imprimibles de una prenda. */
export type SurfaceId = "front" | "back" | "sleeveL" | "sleeveR";

/** Modos de colocación del editor. */
export type PlacementMode = "free" | "preset";

/** Rect en el espacio de impresión de una superficie: [u0, v0, u1, v1]. */
export type PrintRect = [number, number, number, number];

/** Marco de proyección propio de una manga (calculado del GLB real). */
export interface SleeveFrame {
  /** Punto ancla (extremo del dobladillo de la manga) en el plano XY. */
  anchor: [number, number];
  /** Vector unitario del dobladillo hacia el hombro («arriba» del estampado). */
  aHat: [number, number];
  /** Vector unitario perpendicular, orientado hacia afuera de la manga. */
  cHat: [number, number];
  /** Rango de la coordenada a lo largo del eje [mín, máx]. */
  sRange: [number, number];
  /** Rango de la coordenada transversal [mín, máx]. */
  cRange: [number, number];
}

/** Configuración UV de una superficie: espacio de impresión y zonas válidas. */
export interface SurfaceConfig {
  /** Zona recomendada de estampado (guía visible en el editor). */
  zone: PrintRect;
  /**
   * LÍMITE FÍSICO imprimible de la superficie [u0, v0, u1, v1]: la parte
   * del espacio de impresión [0,1]² donde la malla tiene geometría real
   * de esa región (verificado contra el GLB — scripts/inspect_print_space
   * .mjs). Los diseños se restringen a este rect (no a la zona): es el
   * borde técnico real, no un límite artificial de la interfaz.
   */
  bounds: PrintRect;
  /** Marco propio (solo mangas; frente/espalda usan la proyección global). */
  frame?: SleeveFrame;
}

/** Configuración completa de una prenda, derivada de la inspección del GLB. */
export interface GarmentConfig {
  id: GarmentId;
  /** Nombre visible. */
  name: string;
  /** Descripción corta para el selector. */
  description: string;
  /** Ruta del GLB (respetando el basePath de publicación). */
  model: string;
  /**
   * Normalización de presentación OPCIONAL (solo prendas que la necesiten).
   * Escala UNIFORME por altura objetivo + centrado en el origen, calculada
   * sobre el bbox real de la geometría cargada. El GLB original no se
   * modifica; todos los umbrales/zonas/marcos del config viven en este
   * espacio canónico (el mismo de classic/oversize).
   */
  normalize?: { height: number };
  /** Umbral |x| que separa el torso de las mangas (clasificación de caras). */
  xThreshold: number;
  /** Proyección global frente/espalda: bbox XY del modelo. */
  projection: { x0: number; x1: number; y0: number; y1: number };
  /** Dimensiones del modelo para encuadre de cámara. */
  bounds: { min: [number, number, number]; max: [number, number, number]; size: [number, number, number] };
  /** Landmarks usados para las zonas (documentación de la inspección). */
  landmarks: { torsoHalfWidth: number; neckY: number; hemY: number };
  /** Caras por región tras la clasificación (auditoría del GLB). */
  faceCounts: { outerFront: number; outerBack: number; sleeveL: number; sleeveR: number; interior: number };
  /** Superficies imprimibles con sus zonas reales. */
  surfaces: Record<SurfaceId, SurfaceConfig>;
  /** Tallas disponibles. */
  sizes: string[];
  /** Cobertura de cada zona (validación contra la malla). */
  zoneCoverage: Record<SurfaceId, number>;
}

/** Un archivo de imagen subido por el cliente (PNG). */
export interface DesignAsset {
  id: string;
  /** Nombre del archivo original. */
  name: string;
  /** Dimensiones originales en píxeles. */
  width: number;
  height: number;
  /** PNG completo en dataURL — nunca se modifica el original. */
  dataUrl: string;
  /** Miniatura para el panel de capas. */
  thumb: string;
  /** Peso en bytes del archivo original. */
  bytes: number;
}

/** Un estampado colocado sobre una superficie. */
export interface DesignItem {
  id: string;
  /** Imagen referenciada por id de asset. */
  assetId: string;
  surface: SurfaceId;
  /** Centro en el espacio de impresión de la superficie (u,v ∈ [0,1]). */
  x: number;
  y: number;
  /** Ancho del diseño como fracción del ancho de la zona (0..1). */
  scale: number;
  /** Rotación en grados (antihoraria en el espacio 2D). */
  rotation: number;
  /** Orden de dibujo dentro de la superficie (mayor = encima). */
  order: number;
  visible: boolean;
  locked: boolean;
}

/** Vista de producto (posiciones de cámara preparadas). */
export type ProductView = "free" | "front" | "neck" | "back";

/** Instantánea serializable del estado del estudio. */
export interface StudioSnapshot {
  garment: GarmentId;
  size: string;
  color: string;
  designs: DesignItem[];
  /** Assets referenciados por la instantánea. */
  assets: DesignAsset[];
  mode: PlacementMode;
  savedAt: number;
  /**
   * Formato de los datos de escala/posición. 2 = escala relativa al ANCHO
   * FÍSICO (bounds) de la superficie y espacio U con los espejos corregidos
   * (espalda y manga izquierda). 1/undefined = formato antiguo (escala
   * relativa a la zona y U sin espejo): loadSnapshot lo migra automáticamente.
   */
  format?: number;
}

/** Personalización guardada por nombre. */
export interface SavedDesign {
  id: string;
  name: string;
  snapshot: StudioSnapshot;
}

/** Resultado de la validación de un archivo subido. */
export interface ValidationResult {
  ok: boolean;
  error?: string;
  asset?: DesignAsset;
}
