/**
 * One run of the intro engine on a canvas, shared by the worker (OffscreenCanvas) and the main-thread fallback.
 * Time is anchored to the head script's first-paint clock (`t0`, epoch ms), so a late start, a busy main thread or a
 * worker all draw the same frame at the same moment, and the end time never moves.
 */
import portrait from "@/generated/portrait.json";
import { decodeGrid, type EncodedGrid } from "@/lib/portrait/grid";
import { beatsFor, geometry, prepare, renderer, type Kind } from "./timeline";

export type Target = { x: number; y: number; s: number };
export type Scene = {
  kind: Kind;
  phone: boolean;
  /** When the engine joined, ms after t0 (a late join shortens the rain). */
  join: number;
  t0: number;
  w: number;
  h: number;
  dpr: number;
  /** 371 levels, week by week, oldest first. */
  rain: Uint8Array;
  /** [empty, level 1 … 4, page background] */
  colors: string[];
  target: Target;
  hairline: boolean;
};

type Canvasish = { width: number; height: number };
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const grids = portrait.grids as Record<string, EncodedGrid>;

export function createRun(canvas: Canvasish, ctx: Ctx, scene: Scene, now: () => number) {
  const grid = decodeGrid(grids[scene.phone ? "s36" : "s64"]!);
  const prep = prepare(grid, scene.rain);
  const beats = beatsFor(scene.kind, scene.phone, scene.join);
  const size = (w: number, h: number, dpr: number) => {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  };
  size(scene.w, scene.h, scene.dpr);
  let geo = geometry(grid, scene.w, scene.h, scene.target);
  const r = renderer(ctx, prep, beats, scene.colors, geo, scene.hairline);
  let frozen: number | null = null;
  return {
    beats,
    geo: () => geo,
    /** Draws the current frame; returns the time drawn, so the caller knows when to stop. */
    tick() {
      const t = frozen ?? now() - scene.t0;
      r.draw(Math.min(t, beats.end));
      return t;
    },
    seek(ms: number) {
      frozen = ms;
      r.draw(ms);
    },
    resize(w: number, h: number, dpr: number, target: Target) {
      size(w, h, dpr);
      geo = geometry(grid, w, h, target);
      r.resize(geo);
    },
  };
}

/** requestAnimationFrame where there is one (window, and workers in current browsers), else a 60 Hz timer. */
export const nextFrame = (fn: () => void) =>
  typeof requestAnimationFrame === "function" ? requestAnimationFrame(fn) : setTimeout(fn, 16);
export const cancelFrame = (id: number) =>
  typeof cancelAnimationFrame === "function" ? cancelAnimationFrame(id) : clearTimeout(id);
