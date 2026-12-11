import type { GarmentConfig } from "@/types/customizer";

/**
 * REMERA CLÁSICA — configuración derivada de la inspección real del GLB
 * (mint.gg «White Crew Neck T-Shirt», licencia CC0 1.0).
 *
 * · 1 malla · 1 material · 3 texturas (base / normal / rough) · 19.440 triángulos.
 * · El atlas UV original está fragmentado y frente/espalda SOLAPAN en UV,
 *   así que los estampados NO se pintan en el atlas: cada región proyecta su
 *   propio espacio de impresión (ver lib/customizer/geometry.ts).
 * · Zonas validadas contra la malla (cobertura de triángulos en la zona):
 *   frente 99,4% · espalda 100% · manga izq 94,6% · manga der 93,2%.
 *
 * Los datos de zonas/marcos salen de scripts/inspect_glb_v3.py.
 */
export const classic: GarmentConfig = {
  id: "classic",
  name: "Remera clásica",
  description: "Cuello redondo, corte regular",
  model: "models/remera-clasica.glb",
  xThreshold: 0.5199,
  projection: { x0: -0.8659, x1: 0.8665, y0: -0.9577, y1: 0.9467 },
  bounds: {
    min: [-0.8659, -0.9577, -0.4226],
    max: [0.8665, 0.9467, 0.4258],
    size: [1.7324, 1.9044, 0.8484],
  },
  landmarks: { torsoHalfWidth: 0.5013, neckY: 0.4773, hemY: -0.9163 },
  faceCounts: { outerFront: 3186, outerBack: 2854, sleeveL: 847, sleeveR: 864, interior: 11689 },
  surfaces: {
    // bounds = límite FÍSICO verificado contra la malla (cobertura de
    // geometría ≥30% por celda): el torso frontal/espalda existe en
    // u ∈ [0.20, 0.80] (xThreshold 0.5199 sobre la proyección) y v casi
    // todo el alto. La zona queda como guía recomendada dentro.
    front: { zone: [0.2358, 0.5186, 0.7642, 0.7386], bounds: [0.2, 0.03, 0.8, 0.94] },
    back: { zone: [0.2426, 0.2327, 0.7574, 0.6927], bounds: [0.2, 0.02, 0.8, 0.96] },
    sleeveL: {
      zone: [0.24, 0.45, 0.76, 0.82],
      bounds: [0.03, 0.04, 0.97, 0.96],
      frame: {
        anchor: [-0.69516, 0.07668],
        aHat: [0.19509, 0.98079],
        cHat: [-0.98079, 0.19509],
        sRange: [0, 0.74014],
        cRange: [-0.15157, 0.18739],
      },
    },
    sleeveR: {
      zone: [0.24, 0.45, 0.76, 0.82],
      bounds: [0.03, 0.04, 0.97, 0.96],
      frame: {
        anchor: [0.69787, 0.0797],
        aHat: [-0.19416, 0.98097],
        cHat: [0.98097, 0.19416],
        sRange: [0, 0.74694],
        cRange: [-0.15308, 0.18582],
      },
    },
  },
  sizes: ["P", "M", "L", "XL", "XXL", "XXXL"],
  zoneCoverage: { front: 0.994, back: 1.0, sleeveL: 0.946, sleeveR: 0.932 },
};
