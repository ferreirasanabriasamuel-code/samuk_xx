import type { GarmentConfig } from "@/types/customizer";

/**
 * REMERA OVERSIZE — configuración derivada de la inspección real del GLB
 * (mint.gg «Oversized T-Shirt», licencia CC0 1.0).
 *
 * · 1 malla · 1 material · 3 texturas (base / normal / rough) · 18.698 triángulos.
 * · Hombros caídos, mangas más amplias y caída más larga que la clásica.
 * · Zonas validadas contra la malla (cobertura de triángulos en la zona):
 *   frente 100% · espalda 100% · manga izq 90,8% · manga der 89,3%.
 *
 * Las mangas de la oversize cuelgan más verticales (hombro caído): por eso
 * su marco propio tiene el eje casi vertical y la zona de impresión es
 * más angosta que la de la clásica. No comparten mapa de impresión.
 */
export const oversized: GarmentConfig = {
  id: "oversized",
  name: "Remera oversize",
  description: "Hombros caídos, corte amplio",
  model: "models/remera-oversize.glb",
  xThreshold: 0.5203,
  projection: { x0: -0.8663, x1: 0.8671, y0: -0.9466, y1: 0.9455 },
  bounds: {
    min: [-0.8663, -0.9466, -0.3534],
    max: [0.8671, 0.9455, 0.356],
    size: [1.7335, 1.892, 0.7094],
  },
  landmarks: { torsoHalfWidth: 0.519, neckY: 0.4734, hemY: -0.9022 },
  faceCounts: { outerFront: 3336, outerBack: 2987, sleeveL: 860, sleeveR: 818, interior: 10697 },
  surfaces: {
    // bounds = límite FÍSICO verificado contra la malla: torso en
    // u ∈ [0.20, 0.80]; mangas casi todo el espacio proyectado.
    front: { zone: [0.2258, 0.5155, 0.7742, 0.7355], bounds: [0.2, 0.04, 0.8, 0.93] },
    back: { zone: [0.2254, 0.2304, 0.7746, 0.6904], bounds: [0.2, 0.02, 0.8, 0.95] },
    sleeveL: {
      zone: [0.32, 0.48, 0.68, 0.78],
      bounds: [0.03, 0.05, 0.97, 0.95],
      frame: {
        anchor: [-0.68776, -0.26004],
        aHat: [0.14261, 0.98978],
        cHat: [-0.98978, 0.14261],
        sRange: [0, 0.97401],
        cRange: [-0.16066, 0.19823],
      },
    },
    sleeveR: {
      zone: [0.32, 0.48, 0.68, 0.78],
      bounds: [0.03, 0.05, 0.97, 0.95],
      frame: {
        anchor: [0.68437, -0.26016],
        aHat: [-0.13359, 0.99104],
        cHat: [0.99104, 0.13359],
        sRange: [0, 0.96244],
        cRange: [-0.1557, 0.20102],
      },
    },
  },
  sizes: ["P", "M", "L", "XL", "XXL", "XXXL"],
  zoneCoverage: { front: 1.0, back: 1.0, sleeveL: 0.908, sleeveR: 0.893 },
};
