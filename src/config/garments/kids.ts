import type { GarmentConfig } from "@/types/customizer";

/**
 * REMERA KIDS — MODELO ORIGINAL DE TRES MALLAS (Hi_T-shirt.fbx, CGTrader).
 *
 * · GLB: models/remera-kids-prueba.glb — export directo de Blender del FBX
 *   original, con las TRES mallas de referencia intactas:
 *     – "Hi_T_shirt:Collar_Stand_FRONT_3154" (cuello) 1.214 triángulos
 *     – "Hi_T_shirt:Base_FRONT_3160" (cuerpo+mangas) 53.720 triángulos
 *     – "Hi_T_shirt:Patch_FRONT_3166" (etiqueta trasera) 68 triángulos
 *   TOTAL 55.002 triángulos · 28.631 vértices · 3 materiales · sin texturas.
 *   Verificado contra la inspección documentada del modelo (dimensiones
 *   7.491×7.034×3.403 unidades mundo, UV U[−1.058,1.037] V[−1.220,1.292],
 *   21.428 vértices con UV fuera de 0–1).
 *
 * · El nodo del export (t=[0.017, 12.898, −0.236], rotación X+90°, escala
 *   0.01) se hornea en geometry.ts y se normaliza con escala UNIFORME
 *   (altura 1.32, mismo tamaño de presentación que antes) centrada en el
 *   origen, la convención de classic/oversize. Sin deformaciones ni escalas
 *   no uniformes: la geometría original queda intacta.
 *
 * · El atlas UV original está fuera de [0,1] y fragmentado, así que los
 *   estampados NO se pintan en el atlas: cada región proyecta su propio
 *   espacio de impresión (ver lib/customizer/geometry.ts).
 *
 * · Clasificación derivada de la geometría real (scripts/derive_kids_
 *   3mallas.py): xThreshold 0.4443 = valle de la costura hombro/manga
 *   (histograma de |x| de caras frontales superior); caras por región:
 *   frente 17.398 · espalda 20.066 · manga izq 1.910 · manga der 1.929 ·
 *   interior 13.699. Marcos de mangas por PCA del dobladillo, con rangos
 *   RELATIVOS AL ANCLA (v=0 dobladillo → v=1 hombro).
 *
 * · Zonas validadas contra la malla (cobertura de triángulos en la zona):
 *   frente 92,8% · espalda 93,8% · manga izq 99,9% · manga der 99,9%.
 *   Validación visual independiente (render de regiones y patrón de
 *   prueba de estampado por cuadrantes) en /tmp/kids-3mallas.
 *
 * · TALLES EXCLUSIVOS infantiles: 6 · 8 · 10 · 12 · 14 · 16 (nunca P/M/L).
 */
export const kids: GarmentConfig = {
  id: "kids",
  name: "Remera kids",
  description: "Cuello redondo, corte infantil",
  model: "models/remera-kids-prueba.glb",
  normalize: { height: 1.32 },
  xThreshold: 0.4443,
  projection: { x0: -0.7028, x1: 0.7028, y0: -0.66, y1: 0.66 },
  bounds: {
    min: [-0.7028, -0.66, -0.3193],
    max: [0.7028, 0.66, 0.3193],
    size: [1.4056, 1.32, 0.6385],
  },
  landmarks: { torsoHalfWidth: 0.3919, neckY: 0.5821, hemY: -0.6108 },
  faceCounts: { outerFront: 17398, outerBack: 20066, sleeveL: 1910, sleeveR: 1929, interior: 13699 },
  surfaces: {
    // bounds = límite FÍSICO verificado contra la malla: torso en
    // u ∈ [0.185, 0.815]; mangas casi todo el espacio proyectado.
    front: { zone: [0.1839, 0.02, 0.8161, 0.86], bounds: [0.185, 0.04, 0.815, 0.92] },
    back: { zone: [0.1839, 0.0, 0.8161, 0.92], bounds: [0.185, 0.03, 0.815, 0.93] },
    sleeveL: {
      zone: [0.0, 0.0, 1.0, 1.0],
      bounds: [0.02, 0.03, 0.98, 0.97],
      frame: {
        anchor: [-0.47953, -0.02255],
        aHat: [0.04649, 0.99892],
        cHat: [-0.99892, 0.04649],
        sRange: [-0.03274, 0.50674],
        cRange: [-0.03392, 0.22529],
      },
    },
    sleeveR: {
      zone: [0.0, 0.0, 1.0, 1.0],
      bounds: [0.02, 0.03, 0.98, 0.97],
      frame: {
        anchor: [0.47936, -0.03475],
        aHat: [-0.04963, 0.99877],
        cHat: [0.99877, 0.04963],
        sRange: [-0.03352, 0.51081],
        cRange: [-0.03333, 0.22567],
      },
    },
  },
  sizes: ["6", "8", "10", "12", "14", "16"],
  zoneCoverage: { front: 0.928, back: 0.938, sleeveL: 0.999, sleeveR: 0.999 },
};
