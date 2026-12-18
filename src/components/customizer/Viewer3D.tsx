"use client";

/**
 * VISOR 3D — React Three Fiber.
 *
 * · Carga el GLB elegido, construye las regiones imprimibles (geometry.ts)
 *   y las ilumina como un packshot de catálogo (tela mate, luz suave).
 * · Vistas de producto: FRENTE / CUELLO / ESPALDA con transición animada,
 *   más órbita libre (mouse y táctil) con zoom.
 * · Los estampados se re-componen con cada cambio (compositor) y el
 *   material de tela reacciona al color elegido sin tocar los diseños.
 */

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { garments } from "@/config/garments";
import { useStudio } from "@/lib/customizer/store";
import { buildGarmentRuntime, type GarmentRuntime } from "@/lib/customizer/geometry";

/* ── Estado de carga compartido con el layout ───────────────────────── */

const loadListeners = new Set<(loading: boolean) => void>();
export function onModelLoading(cb: (loading: boolean) => void): () => void {
  loadListeners.add(cb);
  return () => loadListeners.delete(cb);
}
function emitLoading(loading: boolean): void {
  for (const cb of loadListeners) cb(loading);
}

/* ── Captura del visor para el resumen ──────────────────────────────── */

const viewerBridge: {
  gl?: THREE.WebGLRenderer;
  scene?: THREE.Scene;
  camera?: THREE.Camera;
} = {};

export function captureViewerThumbnail(): string | null {
  const { gl, scene, camera } = viewerBridge;
  if (!gl || !scene || !camera) return null;
  try {
    gl.render(scene, camera);
    return gl.domElement.toDataURL("image/png");
  } catch {
    return null;
  }
}

/* ── Captura de producto (frente/espalda) para la lámina ─────────────
 *
 * Renderiza la MISMA escena del visor — modelo real, color de tela y
 * estampados compuestos incluidos — con una cámara auxiliar encuadrada
 * como vista de producto (la misma matemática de CameraRig), a
 * resolución alta y fondo transparente. La cámara del cliente NO se
 * toca: al terminar se restauran pixelRatio y tamaño del renderer y el
 * bucle normal del visor sigue exactamente donde estaba. */
export function captureProductShot(side: "front" | "back", px: number): string | null {
  const { gl, scene } = viewerBridge;
  if (!gl || !scene) return null;
  const g = garments[useStudio.getState().garment];
  const [w, h] = g.bounds.size;
  const centerY = (g.bounds.min[1] + g.bounds.max[1]) / 2;
  const fov = 30 * (Math.PI / 180);
  const dist = (Math.max(h, w * 0.72) / 2 / Math.tan(fov / 2)) * 1.28;
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  cam.position.set(0, centerY + 0.08, side === "front" ? dist : -dist);
  cam.lookAt(0, centerY, 0);
  cam.updateProjectionMatrix();
  const prevRatio = gl.getPixelRatio();
  const prevSize = gl.getSize(new THREE.Vector2());
  try {
    gl.setPixelRatio(1);
    gl.setSize(px, px, false); // buffer de captura, sin tocar el CSS
    gl.render(scene, cam);
    return gl.domElement.toDataURL("image/png");
  } catch {
    return null;
  } finally {
    gl.setPixelRatio(prevRatio);
    gl.setSize(prevSize.x, prevSize.y, false);
  }
}

function Bridge(): null {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    viewerBridge.gl = gl;
    viewerBridge.scene = scene;
    viewerBridge.camera = camera;
    return () => {
      viewerBridge.gl = undefined;
      viewerBridge.scene = undefined;
      viewerBridge.camera = undefined;
    };
  }, [gl, scene, camera]);
  return null;
}

/* ── Modelo de la prenda ────────────────────────────────────────────── */

function GarmentModel(): null | React.JSX.Element {
  const garment = useStudio((s) => s.garment);
  const color = useStudio((s) => s.color);
  const [runtime, setRuntime] = useState<GarmentRuntime | null>(null);
  const prev = useRef<GarmentRuntime | null>(null);

  useEffect(() => {
    let alive = true;
    emitLoading(true);
    buildGarmentRuntime(garments[garment], useStudio.getState().color)
      .then((rt) => {
        if (!alive) {
          rt.dispose();
          return;
        }
        prev.current?.dispose();
        prev.current = rt;
        setRuntime(rt);
        emitLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        prev.current?.dispose();
        prev.current = null;
        setRuntime(null);
        useStudio.getState().setToast({ kind: "error", text: "No se pudo cargar el modelo 3D." });
        emitLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [garment]);

  useEffect(() => {
    return () => {
      prev.current?.dispose();
      prev.current = null;
      emitLoading(false);
    };
  }, []);

  useEffect(() => {
    if (!runtime) return;
    runtime.interiorMaterial.color.set(color);
    for (const m of Object.values(runtime.printMaterials)) {
      m?.color.set(color);
    }
  }, [runtime, color]);

  if (!runtime) return null;
  return <primitive object={runtime.group} />;
}

/* ── Cámara: vistas de producto + órbita libre ───────────────────────── */

interface CamAnim {
  active: boolean;
  pos: THREE.Vector3;
  target: THREE.Vector3;
}

function CameraRig(): React.JSX.Element {
  const controls = useRef<OrbitControlsImpl | null>(null);
  const garment = useStudio((s) => s.garment);
  const view = useStudio((s) => s.view);
  const viewSeq = useStudio((s) => s.viewSeq);
  const anim = useRef<CamAnim>({
    active: false,
    pos: new THREE.Vector3(),
    target: new THREE.Vector3(),
  });

  useEffect(() => {
    const g = garments[garment];
    const [w, h] = g.bounds.size;
    const centerY = (g.bounds.min[1] + g.bounds.max[1]) / 2;
    const fov = 30 * (Math.PI / 180);
    const dist = (Math.max(h, w * 0.72) / 2 / Math.tan(fov / 2)) * 1.28;
    const neckY = g.landmarks.neckY;
    let pos: THREE.Vector3;
    let target: THREE.Vector3;
    switch (view) {
      case "front":
        pos = new THREE.Vector3(0, centerY + 0.08, dist);
        target = new THREE.Vector3(0, centerY, 0);
        break;
      case "back":
        pos = new THREE.Vector3(0, centerY + 0.08, -dist);
        target = new THREE.Vector3(0, centerY, 0);
        break;
      case "neck":
        // detalle del cuello: plano cercano sobre el canesú, mirando el ribete
        pos = new THREE.Vector3(0.1, neckY + 0.58, 0.9);
        target = new THREE.Vector3(0, neckY + 0.1, 0.02);
        break;
      default:
        // libre: encuadre de presentación 3/4
        pos = new THREE.Vector3(dist * 0.42, centerY + 0.3, dist * 0.96);
        target = new THREE.Vector3(0, centerY, 0);
    }
    anim.current = { active: true, pos, target };
  }, [view, viewSeq, garment]);

  useFrame((_, dt) => {
    const a = anim.current;
    const ctrl = controls.current;
    if (!a.active || !ctrl) return;
    const t = 1 - Math.pow(0.0015, Math.min(dt, 0.06));
    ctrl.target.lerp(a.target, t);
    ctrl.object.position.lerp(a.pos, t);
    ctrl.update();
    if (ctrl.object.position.distanceTo(a.pos) < 0.005 && ctrl.target.distanceTo(a.target) < 0.003) {
      a.active = false;
    }
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.12}
      minDistance={0.7}
      maxDistance={9}
      rotateSpeed={0.85}
      onStart={() => {
        // el usuario toma el control: se cancela la animación en curso
        anim.current.active = false;
        if (useStudio.getState().view !== "free") {
          useStudio.setState({ view: "free" });
        }
      }}
    />
  );
}

/* ── Luz de packshot ────────────────────────────────────────────────── */

function StudioLights(): React.JSX.Element {
  return (
    <>
      <hemisphereLight args={["#ffffff", "#8d8d8d", 0.65]} />
      <directionalLight position={[3.2, 4.2, 4.6]} intensity={2.5} />
      <directionalLight position={[-4.2, 1.6, 2.4]} intensity={0.75} />
      <directionalLight position={[-1, 3.2, -4.4]} intensity={0.85} />
      {/* contraluz de packshot: recorta la silueta de la tela oscura
          sobre el azulejo oscuro del modo noche */}
      <directionalLight position={[0, 2.6, -5.2]} intensity={2.2} />
      <directionalLight position={[4.8, 1.2, -1.4]} intensity={0.5} />
    </>
  );
}

/* ── Sombra de contacto: se apoya en el bajo real de cada prenda ───── */

function GarmentGroundShadow(): React.JSX.Element {
  const garment = useStudio((s) => s.garment);
  const groundY = garments[garment].bounds.min[1] - 0.015;
  return (
    <ContactShadows
      position={[0, groundY, 0]}
      opacity={0.38}
      scale={7}
      blur={2.7}
      far={2.2}
      resolution={512}
      frames={Infinity}
      color="#1a1a1a"
    />
  );
}

/* ── Visor completo ─────────────────────────────────────────────────── */

export function Viewer3D(): React.JSX.Element {
  return (
    <Canvas
      className="!touch-pan-y"
      gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
      dpr={[1, 2]}
      camera={{ fov: 30, position: [1.6, 0.4, 3.8], near: 0.1, far: 60 }}
    >
      <Bridge />
      <StudioLights />
      <GarmentModel />
      <CameraRig />
      <GarmentGroundShadow />
    </Canvas>
  );
}
