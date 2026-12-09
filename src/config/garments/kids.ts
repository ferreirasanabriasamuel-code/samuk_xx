import type { GarmentConfig } from "@/types/customizer";

/**
 * REMERA KIDS — configuración derivada de la inspección real del GLB
 * generado desde Hi_T-shirt.fbx (CGTrader, alta calidad, adaptado).
 *
 * · 1 malla · 1 material · 3 texturas (base / MR / normal) · 55.002 triángulos.
 * · El atlas UV original está fuera de [0,1] y fragmentado, así que los
 *   estampados NO se pintan en el atlas: cada región proyecta su propio
 *   espacio de impresión (ver lib/customizer/geometry.ts).
 * · Adaptación infantil: cuerpo 14% más corto, torso 20% más angosto,
 *   hombros 8% menores (deformación por regiones, no escala uniforme).
 * · Zonas validadas contra la malla (cobertura de triángulos en la zona):
 *   frente 89,4% · espalda 97,1% · manga izq 81,0% · manga der 82,7%.
 * · TALLES EXCLUSIVOS infantiles: 6 · 8 · 10 · 12 · 14 · 16 (nunca P/M/L).
 *
 * Los datos de zonas/marcos salen de scripts/inspect_kids_glb.py.
 */
export const kids: GarmentConfig = {
  id: "kids",
  name: "Remera kids",
  description: "Cuello redondo, corte infantil",
  model: "models/remera-kids.glb",
  xThreshold: 0.32,
  projection: { x0: -0.699, x1: 0.699, y0: 0.0, y1: 1.32 },
  bounds: {
    min: [-0.699, 0.0, -0.3008],
    max: [0.699, 1.32, 0.3008],
    size: [1.398, 1.32, 0.6015],
  },
  landmarks: { torsoHalfWidth: 0.296, neckY: 1.2421, hemY: 0.0423 },
  faceCounts: { outerFront: 15749, outerBack: 16923, sleeveL: 2942, sleeveR: 2871, interior: 16517 },
  surfaces: {
    front: { zone: [0.27, 0.03, 0.73, 0.84] },
    back: { zone: [0.27, 0.01, 0.73, 0.99] },
    sleeveL: {
      zone: [0.0, 0.0, 1.0, 1.0],
      frame: {
        anchor: [-0.39569, 0.55707],
        aHat: [0.12471, 0.99219],
        cHat: [-0.99219, 0.12471],
        sRange: [-0.24872, 0.46224],
        cRange: [-0.1477, 0.23039],
      },
    },
    sleeveR: {
      zone: [0.0, 0.0, 1.0, 1.0],
      frame: {
        anchor: [0.39013, 0.54709],
        aHat: [-0.11769, 0.99305],
        cHat: [0.99305, 0.11769],
        sRange: [-0.25154, 0.46705],
        cRange: [-0.14231, 0.23439],
      },
    },
  },
  sizes: ["6", "8", "10", "12", "14", "16"],
  zoneCoverage: { front: 0.894, back: 0.971, sleeveL: 0.81, sleeveR: 0.827 },
};
