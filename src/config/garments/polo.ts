import type { GarmentConfig } from "@/types/customizer";

/**
 * CAMISETA POLO — configuración derivada de la inspección real del GLB
 * (mint.gg «White Polo Shirt», tercer modelo adulto del estudio).
 *
 * · 1 malla · 1 material · 3 texturas (diffuse / orm / normal) 2048² ·
 *   18.778 triángulos · 12.407 vértices · nodo identidad, ya centrado.
 * · Revisión técnica del GLB (scripts/derive_polo.py): winding 100%
 *   consistente con las normales (sin caras invertidas), alphaMode OPAQUE
 *   (sin transparencia), doubleSided=false, UV dentro de [0,1] sin
 *   coordenadas fuera de rango, texturas decodifican correctamente.
 * · El atlas UV original está fragmentado y frente/espalda SOLAPAN, así
 *   que los estampados NO se pintan en el atlas: cada región proyecta su
 *   propio espacio de impresión (ver lib/customizer/geometry.ts).
 * · xThreshold 0.47: el torso puro (bajo la sisa) llega a |x| máx 0.4599
 *   (esquinas del dobladillo) y la manga sana arranca arriba; 0.47 deja
 *   margen de costura como en clásica (0.5199 > 0.5013).
 * · Zonas validadas contra la malla (cobertura de triángulos en la zona):
 *   frente 92,7% · espalda 93,8% · manga izq 99,7% · manga der 99,8%.
 *   El tope del frente (v1 0.88) cubre el pecho hasta la base del cuello
 *   camisero (la vuelta del cuello vive en y>0.72 y queda fuera).
 *
 * Los datos de zonas/marcos salen de scripts/derive_polo.py.
 */
export const polo: GarmentConfig = {
  id: "polo",
  name: "Camiseta polo",
  description: "Cuello camisero, tapeta de botones",
  model: "models/camiseta-polo.glb",
  xThreshold: 0.47,
  projection: { x0: -0.722, x1: 0.7229, y0: -0.943, y1: 0.9506 },
  bounds: {
    min: [-0.722, -0.943, -0.351],
    max: [0.7229, 0.9506, 0.3531],
    size: [1.445, 1.8936, 0.7041],
  },
  landmarks: { torsoHalfWidth: 0.4481, neckY: 0.8432, hemY: -0.8914 },
  faceCounts: { outerFront: 5028, outerBack: 4340, sleeveL: 779, sleeveR: 819, interior: 7812 },
  surfaces: {
    // bounds = límite FÍSICO verificado contra la malla: torso en
    // u ∈ [0.175, 0.825]; mangas casi todo el espacio proyectado.
    front: { zone: [0.175, 0.02, 0.825, 0.88], bounds: [0.175, 0.04, 0.825, 0.9] },
    back: { zone: [0.175, 0.0, 0.825, 0.92], bounds: [0.175, 0.03, 0.825, 0.94] },
    sleeveL: {
      zone: [0.0, 0.0, 1.0, 1.0],
      bounds: [0.02, 0.03, 0.98, 0.97],
      frame: {
        anchor: [-0.56546, 0.05613],
        aHat: [0.08632, 0.99627],
        cHat: [-0.99627, 0.08632],
        sRange: [-0.01094, 0.62231],
        cRange: [-0.08689, 0.15303],
      },
    },
    sleeveR: {
      zone: [0.0, 0.0, 1.0, 1.0],
      bounds: [0.02, 0.03, 0.98, 0.97],
      frame: {
        anchor: [0.57941, 0.05932],
        aHat: [-0.08289, 0.99656],
        cHat: [0.99656, 0.08289],
        sRange: [-0.01288, 0.61802],
        cRange: [-0.10394, 0.13953],
      },
    },
  },
  sizes: ["P", "M", "L", "XL", "XXL", "XXXL"],
  zoneCoverage: { front: 0.927, back: 0.938, sleeveL: 0.997, sleeveR: 0.998 },
};

