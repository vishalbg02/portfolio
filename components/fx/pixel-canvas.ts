import { layoutText, pixelLevel } from "@/lib/pixel/text";
import { subscribePointer } from "@/lib/pointer/loop";
import type { SectionFx } from "./types";

/** Squares this close to the pointer are pushed (LET'S BUILD), CSS px. */
export const PUSH_REACH = 60;
/** How far a square under the pointer is pushed at most, in squares. */
const PUSH_MAX = 0.9;
/** Squares this close are lifted (VISHAL B G), in squares. */
const LIFT_REACH = 1.6;
const SPRING = 0.18;
const DAMP = 0.72;

/** Where a square at (cx, cy) wants to be pushed by a pointer at (px, py): away from it, harder when closer. */
export function pushFor(cx: number, cy: number, px: number, py: number, pitch: number): [number, number] {
  const dx = cx - px;
  const dy = cy - py;
  const d = Math.hypot(dx, dy);
  if (d >= PUSH_REACH) return [0, 0];
  if (d === 0) return [0, -PUSH_MAX * pitch];
  const k = (1 - d / PUSH_REACH) * PUSH_MAX * pitch;
  return [(dx / d) * k, (dy / d) * k];
}

/**
 * The PixelText squares, drawn on a canvas over the SVG while the pointer plays with them: `push` moves the squares
 * within 60 px away from it and springs them back (the LET'S BUILD banner), `lift` raises the ones under it by a
 * level, a little up and one shade brighter (the footer's VISHAL B G). The SVG stays underneath for no-JS and
 * assistive tech; the canvas exists only while something is moving, then the SVG shows again.
 */
export function pixelCanvas(mode: "push" | "lift"): SectionFx {
  return (root) => {
    let svg: SVGSVGElement | null = null;
    let canvas: HTMLCanvasElement | null = null;
    let ctx: CanvasRenderingContext2D | null = null;
    let cells: { col: number; row: number; level: number }[] = [];
    let state = new Float32Array(0); // per square: ox, oy, vx, vy, lit
    let pitch = 13;
    let cell = 10;
    let scale = 1;
    let colors: string[] = [];
    let px = -1e4;
    let py = -1e4;
    let raf = 0;
    let live = false;

    // the SVG on screen (the banner has a phone one and a wide one) and its squares
    const pick = () => {
      const next = [...root.querySelectorAll<SVGSVGElement>("svg[data-px-text]")].find(
        (s) => s.getBoundingClientRect().width > 0,
      );
      if (!next) return false;
      if (next === svg) return true;
      svg = next;
      cell = Number(svg.dataset.pxCell) || 10;
      pitch = cell + (Number(svg.dataset.pxGap) || 3);
      cells = layoutText(svg.dataset.pxText ?? "").cells.map((c) => ({
        ...c,
        level: pixelLevel(c.col, c.row),
      }));
      state = new Float32Array(cells.length * 5);
      return true;
    };
    const start = () => {
      if (live) return;
      live = true;
      const css = getComputedStyle(document.documentElement);
      colors = [0, 1, 2, 3, 4].map((l) => css.getPropertyValue(`--grid-${l}`).trim() || "#39d353");
      canvas ??= Object.assign(document.createElement("canvas"), { className: "px-fx" });
      canvas.setAttribute("aria-hidden", "true");
      const r = svg!.getBoundingClientRect();
      const host = root.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      scale = r.width / (svg!.viewBox.baseVal.width || r.width);
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      canvas.style.cssText = `left:${r.left - host.left}px;top:${r.top - host.top}px;width:${r.width}px;height:${r.height}px`;
      root.appendChild(canvas);
      ctx = canvas.getContext("2d");
      ctx?.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
      root.dataset.pxLive = "";
    };
    const stop = () => {
      live = false;
      cancelAnimationFrame(raf);
      raf = 0;
      state.fill(0);
      canvas?.remove();
      delete root.dataset.pxLive;
    };

    const frame = () => {
      raf = 0;
      if (!svg || !ctx) return;
      const r = svg.getBoundingClientRect();
      // the pointer in the SVG's own units
      const ux = (px - r.left) / scale;
      const uy = (py - r.top) / scale;
      let moving = false;
      let away = false;
      ctx.clearRect(0, 0, r.width / scale, r.height / scale);
      const round = Math.max(1, cell / 5);
      for (let i = 0; i < cells.length; i++) {
        const c = cells[i]!;
        const cx = c.col * pitch + cell / 2;
        const cy = c.row * pitch + cell / 2;
        let tx = 0;
        let ty = 0;
        let lit = 0;
        if (mode === "push") {
          // in CSS px, so the 60 px reach is the same at every width
          const [sx, sy] = pushFor(cx * scale, cy * scale, ux * scale, uy * scale, pitch * scale);
          tx = sx / scale;
          ty = sy / scale;
        } else if (Math.hypot(cx - ux, cy - uy) < LIFT_REACH * pitch) {
          ty = -(pitch - cell);
          lit = 1;
        }
        const o = i * 5;
        state[o + 2] = (state[o + 2]! + (tx - state[o]!) * SPRING) * DAMP;
        state[o + 3] = (state[o + 3]! + (ty - state[o + 1]!) * SPRING) * DAMP;
        state[o] = state[o]! + state[o + 2]!;
        state[o + 1] = state[o + 1]! + state[o + 3]!;
        state[o + 4] = lit;
        if (
          Math.abs(tx - state[o]!) +
            Math.abs(ty - state[o + 1]!) +
            Math.abs(state[o + 2]!) +
            Math.abs(state[o + 3]!) >
          0.05
        )
          moving = true;
        if (lit || Math.abs(state[o]!) + Math.abs(state[o + 1]!) > 0.05) away = true;
        ctx.fillStyle = colors[Math.min(4, c.level + lit)]!;
        ctx.beginPath();
        ctx.roundRect(c.col * pitch + state[o]!, c.row * pitch + state[o + 1]!, cell, cell, round);
        ctx.fill();
      }
      // still springing: next frame; settled but lifted or pushed: wait for the pointer; all home: the SVG again
      if (moving) raf = requestAnimationFrame(frame);
      else if (!away) stop();
    };

    const unsub = subscribePointer((s) => {
      if (s.type !== "mouse") return;
      px = s.x;
      py = s.y;
      // squares a Reveal has not lit yet stay dark
      if (root.dataset.reveal === "armed" || !pick()) return;
      const r = svg!.getBoundingClientRect();
      const reach = mode === "push" ? PUSH_REACH : LIFT_REACH * pitch * scale;
      const near = px > r.left - reach && px < r.right + reach && py > r.top - reach && py < r.bottom + reach;
      if (!near && !live) return;
      start();
      if (!raf) raf = requestAnimationFrame(frame);
    });
    return () => {
      unsub();
      stop();
    };
  };
}
