# Reforma del sistema de estampado — Flive Custom Studio

Fecha: 2026-12-12 · Revisión integral del editor 3D de ropa sobre los CUATRO
modelos (remera clásica · oversize · polo · kids).

Este documento resume las causas reales encontradas, la solución aplicada, los
archivos modificados y las pruebas ejecutadas. Todas las afirmaciones sobre la
geometría se verificaron contra las mallas reales de los GLB con
`scripts/inspect_print_space.mjs` y `scripts/verify_print_pipeline.mjs`.

---

## 1. Problemas encontrados (causas raíz, no síntomas)

### P1 · Límites artificiales de tamaño — CAUSA REAL
`fitScale()` (`src/lib/customizer/uv-mapping.ts`) devolvía como escala máxima
la que hacía al diseño caber dentro de la **zona recomendada** (y además con
tope 1.0 = 100 % del ancho de la zona). `constrain()` (store) fijaba esa escala
y `clampToZone()` mantenía el diseño encerrado en la zona. La zona del pecho de
la clásica cubre solo ~53 % del ancho del torso: la estampa **nunca podía
crecer más allá de esa caja**, aunque la tela siguiera disponible.

### P2 · Área de edición demasiado pequeña — CAUSA REAL
El lienzo del Editor 2D se dimensionaba sobre la **zona** (no sobre la
superficie) y vivía en la columna derecha de 340 px del layout de escritorio;
la columna central del grid (la más ancha) estaba **vacía**
(`<div aria-hidden="true" />`). El cuadro del pecho clásico quedaba en
~328×150 px: un espacio de edición minúsculo que además limitaba visualmente
la estampa (P1).

### P3 · Mangas deformadas — CAUSA REAL (la más grave)
El espacio de impresión de una manga normaliza cada eje por separado:
u = circunferencia/cSpan, v = longitud/sSpan. Como cSpan ≠ sSpan, la
proyección es ANISOTRÓPICA. `surfaceAspectK()` devolvía k = 1 para las
mangas (el comentario «su marco es isométrico» era falso), así que la altura
del diseño no se corregía y **un diseño cuadrado se estiraba a lo largo de la
manga**:

| Prenda | factor de estiramiento (antes) |
| --- | --- |
| clásica | 2,18×–2,20× |
| oversize | 2,70×–2,71× |
| polo | 2,59×–2,64× |
| kids | 2,08×–2,10× |

### P4 · Espalda y manga izquierda ESPEJADAS en el visor 3D
La proyección u ∝ +x es correcta para el frente y la manga derecha, pero:
- **Espalda**: se observa desde −z (pantalla-derecha = −x) ⇒ los estampados
  se veían espejados en el visor y la correspondencia editor 2D ⇄ 3D estaba
  rota para esa superficie.
- **Manga izquierda**: u crece hacia −x ⇒ espejada vista de frente.

Verificado con un rasterizador por software que replica toda la cadena
(printUv → textura → cámara) sobre las mallas reales, en los 4 modelos.

### P5 · Estampas de manga «demasiado pequeñas»
Consecuencia combinada de: zona de manga estrecha (52 % del ancho en
clásica/oversize), la deformación P3 (que obligaba a `fitScale` a recortar la
escala inicial) y el preset 0,85 sobre una base pequeña. El tamaño físico
resultante era ~4–5 cm.

### P6 · Exportación recortada a la zona
`export.ts` componía a resolución de producción pero recortaba **solo la
zona**: cualquier diseño colocado fuera de la zona recomendada (ahora
posible) se habría perdido en el archivo de producción.

---

## 2. Solución aplicada

1. **`bounds` físicos por superficie** (verificados contra la malla):
   cada superficie declara el límite real donde hay geometría de esa región
   (torso u ∈ [0,20, 0,80] para clásica/oversize, [0,175, 0,825] polo,
   [0,185, 0,815] kids; mangas casi todo [0,1]²). Los diseños se restringen a
   los bounds — el límite **técnico real** — y la zona pasa a ser guía
   recomendada (punteada) dentro del editor.

2. **Escala sobre el ancho físico**: `scale` = fracción del ANCHO FÍSICO
   imprimible. 100 % = toda la superficie. `fitScale`/`clampToZone` trabajan
   contra bounds. Migración automática de instantáneas antiguas
   (`StudioSnapshot.format` 1 → 2).

3. **Corrección de anisotropía de mangas**: k = cSpan/sSpan (≈ 0,36–0,48).
   Un cuadrado es un cuadrado sobre la tela, en editor, 3D y exportación.

4. **Espejo corregido** (`flipU`): espalda y manga izquierda invierten u en
   TODA la cadena (editor, textura, export), desde la única fuente de verdad
   de la proyección.

5. **Proyección única**: `geometry.ts` ya no duplica la matemática; importa
   `projectToPrintUv` de `uv-mapping.ts` — el atributo del mesh y el editor
   no pueden discrepar.

6. **Editor 2D sobre la superficie completa**: lienzo = bounds con su aspecto
   físico real (frente ≈ torso entero; manga = manga entera), tamaño grande
   con tope de altura, columna central del grid de escritorio (antes vacía),
   guía punteada de la zona recomendada, aviso «fuera de la zona
   recomendada», asas de transformación con radio de impacto ampliado (18 px)
   para táctil.

7. **Exportación sobre bounds**: los PNG de producción cubren el área física
   completa (nada se recorta) manteniendo el DPI configurado.

8. **Calidad de textura**: frente/espalda 2048², mangas 1024² (antes 1024/512).

### Qué NO cambió
Modelos 3D, identidad visual, estructura del personalizador (visor arriba,
pestañas móviles), gestos (arrastrar/escalar/rotar/pellizco/nudge), historial,
guardado IndexedDB, flujo de exportación y lámina de presentación. Las
funcionalidades previas se conservan; solo se corrigió la matemática de
mapeo y se amplió el lienzo de trabajo.

---

## 3. Archivos modificados

| Archivo | Cambio |
| --- | --- |
| `src/types/customizer.ts` | `SurfaceConfig.bounds`, `StudioSnapshot.format` |
| `src/config/garments/{classic,oversized,polo,kids}.ts` | bounds físicos por superficie (derivados de la malla) |
| `src/lib/customizer/uv-mapping.ts` | k de mangas, flipU, proyección única, escala sobre bounds, fitScale/clamp contra bounds, `boundsPhysicalAspect`, `insideZone`, presets |
| `src/lib/customizer/geometry.ts` | usa la proyección compartida (elimina la copia local) |
| `src/lib/customizer/store.ts` | constrain contra bounds, MIN_SCALE 0,02, align/centro sobre el área física, migración de snapshots |
| `src/lib/customizer/texture-composer.ts` | dibuja sobre ancho físico, resolución 2048/1024 |
| `src/lib/customizer/export.ts` | exporta el área física completa (no solo la zona) |
| `src/components/customizer/Editor2D.tsx` | lienzo = superficie imprimible completa + guía de zona + dimensionado con tope de altura + asas táctiles más grandes |
| `src/components/customizer/CustomizerLayout.tsx` | editor en la columna central de escritorio (antes vacía) |
| `src/components/customizer/DesignToolbar.tsx` | etiquetas «% del área», mínimo 2 % |
| `scripts/inspect_print_space.mjs` | NUEVO: auditoría del espacio de impresión sobre los GLB |
| `scripts/verify_print_pipeline.mjs` | NUEVO: verificación numérica del pipeline con el código real |
| `.gitignore` | caché de verificación |

---

## 4. Pruebas realizadas (resultados)

### Numéricas (código real compilado, 4 prendas × 4 superficies — 82 comprobaciones ✓)
`node scripts/verify_print_pipeline.mjs` — «TODO VERIFICADO»:
- Aspecto físico de un diseño cuadrado = 1,000 en las 16 superficies (antes
  2,08×–2,71× en las mangas).
- `fitScale` = límite físico real: mangas hasta ~94–96 % del ancho físico
  (antes 52 %); torso 100 %.
- Preset mangas 75–77 % del ancho físico (visible de entrada); ancla centrada
  en la zona recomendada; frente a la altura del pecho (comportamiento
  original).
- `clampToZone` contiene el diseño en bounds al arrastrarlo fuera.
- Espejo: render por software de cada superficie desde su cámara natural —
  **se lee correcto en las 16 superficies** (antes espalda y manga izq.
  espejadas).
- `flipU` activo exactamente en espalda y manga izquierda.

### De navegador (headless Chrome sobre el build de producción)
- Subida de PNG con transparencia → pecho: cuadrado 31×32 px, posición de
  pecho correcta.
- Manga izquierda: cuadrado 14×14, **no espejado** (triángulo del logo hacia
  la derecha, como en el archivo), centrado en la manga, adherido a la
  curvatura (visto perpendicular).
- Espalda: cuadrado 39×39, centrado, desde la vista trasera.
- «Agrandar» ×7 sobre una manga: escala llega a 1,000 (100 % del ancho
  físico) sin tope artificial y sin salirse del límite.
- Editor 2D de escritorio: lienzo 372×620 (frente) y 290×620 (manga) — el
  área de trabajo completa — con guía punteada de zona, asas y aviso
  «fuera de la zona recomendada».
- Móvil (390×844): visor 348×369, editor de manga 197×422 dentro de la hoja
  de herramientas; el estado del diseño sobrevive a los cambios de superficie.

### Controles del proyecto
- `npx tsc --noEmit` — sin errores.
- `npm run lint` — 0 errores.
- `npm run build` (producción, export estático) — OK.
- `node scripts/validate_runtime_kids.mjs` — TODO OK (3 mallas, 55.002 tri,
  bounds/regiones/zonas exactos).
- `node scripts/validate_runtime_polo.mjs` — TODO OK.

---

## 5. Pendientes (no simulados como resueltos)

- **`exportConfig.physicalSizes` sigue PROVISIONAL**: las medidas físicas de
  las zonas declaradas no son coherentes con la geometría de los modelos
  (p. ej. manga de clásica declarada 9 cm frente a ~5 cm geométricos). Mientras
  producción no fije las medidas reales, el DPI de exportación se ancla al
  ancho de zona declarado. No es un límite del editor: es un parámetro.
- Los `bounds` se derivaron con umbral de densidad ≥ 30 % por celda de la
  malla; si se quiere cubrir hasta el último pliegue, se ajustan en
  `src/config/garments/*.ts` sin tocar código.
- Cerca de los bordes de una manga el diseño se pliega sobre la curvatura del
  tubo (proyección plana sobre superficie curva): es el comportamiento
  físico real de un estampado sobre tela, no un defecto.
