"use client";

/**
 * EDITOR 2D — espacio de trabajo por superficie.
 *
 * El lienzo muestra el LÍMITE FÍSICO imprimible de la superficie activa
 * (donde la malla tiene geometría real), en su aspecto físico verdadero:
 * frente/espalda = torso completo; mangas = manga completa. La zona
 * RECOMENDADA se dibuja dentro como guía punteada. Los diseños se restringen
 * al límite físico (constrain del store) — no a la zona — así el área de
 * edición nunca limita el tamaño real de la estampa.
 *
 * Manipulación con mouse o gestos táctiles: arrastrar, escalar (esquina,
 * manteniendo proporción), rotar (asa superior), pellizco con dos dedos
 * (escala + rotación) y nudge con teclado. Todo se escribe en el store
 * único → el 3D se actualiza al instante.
 *
 * El tamaño del lienzo se adapta al espacio disponible con tope de altura
 * (la prenda es más alta que ancha: sin tope, un lienzo de torso ocuparía
 * toda la pantalla).
 */

import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import type { DesignItem } from "@/types/customizer";
import { garments, surfaceShort } from "@/config/garments";
import { useStudio } from "@/lib/customizer/store";
import { getComposer } from "@/lib/customizer/texture-composer";
import { boundsH, boundsPhysicalAspect, boundsW, designSize, insideZone, printBounds } from "@/lib/customizer/uv-mapping";

type Handle = { kind: "rotate" } | { kind: "corner"; index: number };

interface Gesture {
  mode: "move" | "scale" | "rotate" | "pinch" | null;
  designId: string | null;
  pointerId: number | null;
  startPrint: { x: number; y: number } | null;
  startDesign: DesignItem | null;
  startDist: number;
  startAngle: number;
  pointers: Map<number, { x: number; y: number }>;
}

/** Radio de impacto de las asas: cómodo con el dedo (44px es el estándar
 *  táctil; 16px de radio + el arrastre por esquina cercana funciona bien). */
const HANDLE_HIT = 18;
const CORNER_LEN = 13;

export function Editor2D(): React.JSX.Element {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const garment = useStudio((s) => s.garment);
  const activeSurface = useStudio((s) => s.activeSurface);
  const designs = useStudio((s) => s.designs);
  const assets = useStudio((s) => s.assets);
  const selectedId = useStudio((s) => s.selectedId);
  const fabricColor = useStudio((s) => s.color);
  const [dim, setDim] = useState({ w: 0, h: 0 });
  const gesture = useRef<Gesture>({
    mode: null,
    designId: null,
    pointerId: null,
    startPrint: null,
    startDesign: null,
    startDist: 0,
    startAngle: 0,
    pointers: new Map(),
  });

  const g = garments[garment];
  const zone = g.surfaces[activeSurface].zone;
  const bnd = printBounds(g, activeSurface);
  const aspect = boundsPhysicalAspect(g, activeSurface);
  const composer = getComposer();

  /* ── métricas del canvas (sobre el LÍMITE FÍSICO, no la zona) ─────── */

  const metrics = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const bw = boundsW(g, activeSurface);
    const bh = boundsH(g, activeSurface);
    return {
      rect,
      pxPerU: rect.width / bw,
      pxPerV: rect.height / bh,
    };
  }, [g, activeSurface]);

  const printToCanvas = useCallback(
    (u: number, v: number): { x: number; y: number } => {
      const m = metrics();
      if (!m) return { x: 0, y: 0 };
      return { x: (u - bnd[0]) * m.pxPerU, y: (bnd[3] - v) * m.pxPerV };
    },
    [metrics, bnd],
  );

  const canvasToPrint = useCallback(
    (x: number, y: number): { x: number; y: number } => {
      const m = metrics();
      if (!m) return { x: 0, y: 0 };
      return {
        x: x / m.pxPerU + bnd[0],
        y: bnd[3] - y / m.pxPerV,
      };
    },
    [metrics, bnd],
  );

  /* ── dimensionamiento responsive con tope de altura ────────────────── */

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const compute = () => {
      const mobile = window.matchMedia("(max-width: 1023px)").matches;
      // tope de altura: el lienzo es la prenda entera (más alto que ancho);
      // sin tope desplazaría todo lo demás fuera de la pantalla
      const maxH = Math.min(Math.round(window.innerHeight * (mobile ? 0.5 : 0.62)), 660);
      let w = wrap.clientWidth;
      let h = Math.round(w / aspect);
      if (h > maxH) {
        h = maxH;
        w = Math.round(h * aspect);
      }
      setDim({ w: Math.max(w, 60), h: Math.max(h, 60) });
    };
    const ro = new ResizeObserver(compute);
    ro.observe(wrap);
    window.addEventListener("resize", compute);
    compute();
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", compute);
    };
  }, [aspect]);

  /* ── dibujo ───────────────────────────────────────────────────────── */

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || dim.w === 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(dim.w * dpr) || canvas.height !== Math.round(dim.h * dpr)) {
      canvas.width = Math.round(dim.w * dpr);
      canvas.height = Math.round(dim.h * dpr);
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = dim.w;
    const H = dim.h;
    const m = metrics();
    if (!m) return;

    // fondo: color de tela actual (contexto real del diseño)
    ctx.fillStyle = fabricColor;
    ctx.fillRect(0, 0, W, H);

    // trama sutil de tela para percibir el plano de impresión
    ctx.save();
    ctx.globalAlpha = 0.05;
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 1;
    for (let x = 8; x < W; x += 9) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 8; y < H; y += 9) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    ctx.restore();

    // guía de la zona RECOMENDADA (punteada) dentro del área física
    const zRect = {
      x: (zone[0] - bnd[0]) * m.pxPerU,
      y: (bnd[3] - zone[3]) * m.pxPerV,
      w: (zone[2] - zone[0]) * m.pxPerU,
      h: (zone[3] - zone[1]) * m.pxPerV,
    };
    ctx.save();
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = "rgba(0,0,0,0.42)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(zRect.x, zRect.y, zRect.w, zRect.h);
    ctx.restore();

    // borde del límite físico (borde real de lo imprimible)
    ctx.save();
    ctx.strokeStyle = "rgba(0,0,0,0.55)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(1, 1, W - 2, H - 2);
    ctx.restore();

    const list = designs
      .filter((d) => d.surface === activeSurface)
      .sort((a, b) => a.order - b.order);

    for (const d of list) {
      const asset = assets[d.assetId];
      const img = composer.image(d.assetId);
      if (!asset) continue;
      const { wu, hv } = designSize(g, activeSurface, d, asset);
      const wpx = wu * m.pxPerU;
      const hpx = hv * m.pxPerV;
      const c = printToCanvas(d.x, d.y);
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate((-d.rotation * Math.PI) / 180);
      if (img && d.visible) {
        ctx.drawImage(img as CanvasImageSource, -wpx / 2, -hpx / 2, wpx, hpx);
      } else if (d.visible) {
        // imagen aún cargando: bloque de posición
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        ctx.strokeStyle = "rgba(0,0,0,0.5)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-wpx / 2, -hpx / 2, wpx, hpx, 3);
        ctx.fill();
        ctx.stroke();
      }
      if (d.id === selectedId) {
        const locked = d.locked;
        ctx.strokeStyle = locked ? "rgba(120,120,120,0.95)" : "#008751";
        ctx.lineWidth = 1.6;
        ctx.setLineDash(locked ? [4, 4] : []);
        ctx.strokeRect(-wpx / 2, -hpx / 2, wpx, hpx);
        ctx.setLineDash([]);
        if (!locked) {
          // asas de esquina
          const corners: [number, number][] = [
            [-wpx / 2, -hpx / 2],
            [wpx / 2, -hpx / 2],
            [wpx / 2, hpx / 2],
            [-wpx / 2, hpx / 2],
          ];
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = "#008751";
          for (const [cx, cy] of corners) {
            ctx.beginPath();
            ctx.rect(cx - CORNER_LEN / 2, cy - CORNER_LEN / 2, CORNER_LEN, CORNER_LEN);
            ctx.fill();
            ctx.stroke();
          }
          // asa de rotación: encima, línea + círculo. En zonas anchas y
          // bajas el asa se sujeta dentro del canvas para seguir accesible.
          const ry = Math.max(-hpx / 2 - 26, -(H / 2) + 20);
          ctx.beginPath();
          ctx.moveTo(0, -hpx / 2);
          ctx.lineTo(0, ry);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, ry - 8, 8, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }, [dim, fabricColor, designs, assets, selectedId, activeSurface, g, composer, metrics, printToCanvas, zone, bnd]);

  useEffect(() => {
    draw();
  }, [draw]);

  // imágenes que terminan de cargar → redibujar
  useEffect(() => {
    const missing = designs.filter((d) => !composer.image(d.assetId));
    if (missing.length === 0) return;
    let cancelled = false;
    Promise.all(missing.map((d) => assets[d.assetId] && composer.ensureAsset(assets[d.assetId]))).then(() => {
      if (!cancelled) draw();
    });
    return () => {
      cancelled = true;
    };
  }, [designs, assets, composer, draw]);

  /* ── hit-testing ──────────────────────────────────────────────────── */

  const designAt = useCallback(
    (px: number, py: number): DesignItem | null => {
      const m = metrics();
      if (!m) return null;
      const list = designs
        .filter((d) => d.surface === activeSurface)
        .sort((a, b) => b.order - a.order);
      for (const d of list) {
        const asset = assets[d.assetId];
        if (!asset) continue;
        const { wu, hv } = designSize(g, activeSurface, d, asset);
        const wpx = wu * m.pxPerU;
        const hpx = hv * m.pxPerV;
        const c = printToCanvas(d.x, d.y);
        const dx = px - c.x;
        const dy = py - c.y;
        const rad = (d.rotation * Math.PI) / 180;
        const lx = dx * Math.cos(rad) + dy * Math.sin(rad);
        const ly = -dx * Math.sin(rad) + dy * Math.cos(rad);
        if (Math.abs(lx) <= wpx / 2 + 2 && Math.abs(ly) <= hpx / 2 + 2) return d;
      }
      return null;
    },
    [designs, assets, activeSurface, g, metrics, printToCanvas],
  );

  const handleAt = useCallback(
    (px: number, py: number): Handle | null => {
      const m = metrics();
      const d = designs.find((x) => x.id === selectedId && x.surface === activeSurface);
      const asset = d && assets[d.assetId];
      if (!d || !asset || !m || d.locked) return null;
      const { wu, hv } = designSize(g, activeSurface, d, asset);
      const wpx = wu * m.pxPerU;
      const hpx = hv * m.pxPerV;
      const c = printToCanvas(d.x, d.y);
      const rad = (d.rotation * Math.PI) / 180;
      const local: [number, number][] = [
        [-wpx / 2, -hpx / 2],
        [wpx / 2, -hpx / 2],
        [wpx / 2, hpx / 2],
        [-wpx / 2, hpx / 2],
        [0, Math.max(-hpx / 2 - 34, -(m.rect.height / 2) + 20)],
      ];
      for (let i = 0; i < local.length; i++) {
        const [lx, ly] = local[i];
        const x = c.x + lx * Math.cos(rad) - ly * Math.sin(rad);
        const y = c.y + lx * Math.sin(rad) + ly * Math.cos(rad);
        if (Math.hypot(px - x, py - y) <= HANDLE_HIT) {
          return i === 4 ? { kind: "rotate" } : { kind: "corner", index: i };
        }
      }
      return null;
    },
    [designs, assets, selectedId, activeSurface, g, metrics, printToCanvas],
  );

  /* ── gestos (mouse + táctil unificado con Pointer Events) ──────────── */

  const localPoint = (e: ReactPointerEvent<HTMLCanvasElement>): { x: number; y: number } => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const p = localPoint(e);
    const gs = gesture.current;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* entornos sintéticos sin puntero activo: el gesto sigue funcionando */
    }
    gs.pointers.set(e.pointerId, p);

    const store = useStudio.getState();

    // segundo dedo sobre un diseño seleccionado → pellizco
    if (gs.pointers.size === 2 && gs.designId) {
      const d = store.designs.find((x) => x.id === gs.designId);
      const asset = d && store.assets[d.assetId];
      if (d && asset) {
        const pts = [...gs.pointers.values()];
        gs.mode = "pinch";
        gs.startDesign = { ...d };
        gs.startDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
        gs.startAngle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
        return;
      }
    }

    const handle = handleAt(p.x, p.y);
    if (handle) {
      const d = store.designs.find((x) => x.id === selectedId);
      const asset = d && store.assets[d.assetId];
      if (!d || !asset) return;
      store.beginGesture();
      gs.mode = handle.kind === "rotate" ? "rotate" : "scale";
      gs.designId = d.id;
      gs.startDesign = { ...d };
      gs.startPrint = canvasToPrint(p.x, p.y);
      gs.startDist = Math.hypot(p.x - printToCanvas(d.x, d.y).x, p.y - printToCanvas(d.x, d.y).y) || 1;
      return;
    }

    const hit = designAt(p.x, p.y);
    if (hit && !hit.locked) {
      store.selectDesign(hit.id);
      store.beginGesture();
      gs.mode = "move";
      gs.designId = hit.id;
      gs.startDesign = { ...hit };
      gs.startPrint = canvasToPrint(p.x, p.y);
      return;
    }
    if (hit && hit.locked) {
      store.selectDesign(hit.id); // seleccionable pero no movible
      gs.mode = null;
      gs.designId = null;
      return;
    }
    store.selectDesign(null);
    gs.mode = null;
    gs.designId = null;
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const gs = gesture.current;
    if (!gs.mode || !gs.designId || !gs.startDesign) return;
    const p = localPoint(e);
    const store = useStudio.getState();
    const d = store.designs.find((x) => x.id === gs.designId);
    if (!d || d.locked) return;

    if (gs.mode === "pinch") {
      gs.pointers.set(e.pointerId, p);
      const pts = [...gs.pointers.values()];
      if (pts.length < 2) return;
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const ang = (Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) * 180) / Math.PI;
      const scale = (gs.startDesign.scale * dist) / gs.startDist;
      const rotation = gs.startDesign.rotation - (ang - (gs.startAngle * 180) / Math.PI);
      store.liveUpdateDesign(d.id, { scale: Math.max(0.02, scale), rotation });
      return;
    }

    if (gs.mode === "move" && gs.startPrint) {
      const now = canvasToPrint(p.x, p.y);
      store.liveUpdateDesign(d.id, {
        x: gs.startDesign.x + (now.x - gs.startPrint.x),
        y: gs.startDesign.y + (now.y - gs.startPrint.y),
      });
      return;
    }

    if (gs.mode === "scale") {
      const center = printToCanvas(d.x, d.y);
      const dist = Math.hypot(p.x - center.x, p.y - center.y);
      const scale = (gs.startDesign.scale * dist) / gs.startDist;
      store.liveUpdateDesign(d.id, { scale: Math.max(0.02, scale) });
      return;
    }

    if (gs.mode === "rotate") {
      const center = printToCanvas(d.x, d.y);
      const ang = (Math.atan2(p.y - center.y, p.x - center.x) * 180) / Math.PI;
      // 0° = derecha; el asa está arriba (-90°): se resta el offset
      store.liveUpdateDesign(d.id, { rotation: gs.startDesign.rotation + (ang + 90) });
    }
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const gs = gesture.current;
    gs.pointers.delete(e.pointerId);
    if (gs.pointers.size === 0) {
      gs.mode = null;
      gs.designId = null;
      gs.startPrint = null;
      gs.startDesign = null;
    } else if (gs.pointers.size === 1 && gs.mode === "pinch") {
      // queda un dedo: termina el pellizco sin arrastre accidental
      gs.mode = null;
      gs.designId = null;
    }
  };

  /* ── teclado ──────────────────────────────────────────────────────── */

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const store = useStudio.getState();
    const d = store.designs.find((x) => x.id === store.selectedId);
    if (!d || d.locked) return;
    const step = e.shiftKey ? 0.02 : 0.005;
    const rot = e.shiftKey ? 15 : 5;
    let handled = true;
    switch (e.key) {
      case "ArrowLeft":
        store.updateDesign(d.id, { x: d.x - step });
        break;
      case "ArrowRight":
        store.updateDesign(d.id, { x: d.x + step });
        break;
      case "ArrowUp":
        store.updateDesign(d.id, { y: d.y + step });
        break;
      case "ArrowDown":
        store.updateDesign(d.id, { y: d.y - step });
        break;
      case "Delete":
      case "Backspace":
        store.removeDesign(d.id);
        break;
      case "Escape":
        store.selectDesign(null);
        break;
      case "+":
      case "=":
        store.updateDesign(d.id, { scale: d.scale * 1.08 });
        break;
      case "-":
        store.updateDesign(d.id, { scale: d.scale / 1.08 });
        break;
      case "r":
      case "R":
        store.updateDesign(d.id, { rotation: d.rotation + rot });
        break;
      default:
        handled = false;
    }
    if (handled) e.preventDefault();
  };

  const selected = designs.find((d) => d.id === selectedId);
  const selectedAsset = selected ? assets[selected.assetId] : null;
  const outOfZone =
    selected && selectedAsset ? !insideZone(g, selected.surface, selected, selectedAsset) : false;

  return (
    <div className="w-full">
      <div
        ref={wrapRef}
        className="flex w-full justify-center outline-none focus-visible:ring-2 focus-visible:ring-ink"
        tabIndex={0}
        role="application"
        aria-label={`Editor 2D — superficie imprimible de ${surfaceShort[activeSurface]}`}
        onKeyDown={onKeyDown}
      >
        <canvas
          ref={canvasRef}
          style={{ width: dim.w || "100%", height: dim.h || 0, touchAction: "none" }}
          className="block cursor-move rounded-none border border-hairline bg-packshot"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        />
      </div>
      <p className="u-micro mt-2 text-muted">
        {selected
          ? `${Math.round(selected.scale * 100)}% del área · ${Math.round(selected.rotation)}°` +
            (outOfZone ? " · fuera de la zona recomendada" : "")
          : "Tocá un diseño para seleccionarlo; arrastralo para moverlo. El punteado marca la zona recomendada."}
      </p>
    </div>
  );
}
