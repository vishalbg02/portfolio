"use client";

import { useEffect, useRef, useState } from "react";
import portrait from "@/generated/portrait.json";
import { decodeGrid, type PixelGrid, type PortraitSize } from "@/lib/portrait/grid";
import {
  LEAN_EVENT,
  REVEAL_MS,
  drawGrid,
  fitGrid,
  flipShown,
  levelColors,
  revealOrder,
} from "@/lib/portrait/canvas";

const ENCODED = { 20: portrait.grids.s20, 36: portrait.grids.s36, 64: portrait.grids.s64 } as const;
const grids = new Map<PortraitSize, PixelGrid>();
const gridOf = (size: PortraitSize) => {
  let g = grids.get(size);
  if (!g) grids.set(size, (g = decodeGrid(ENCODED[size])));
  return g;
};

/**
 * The real photo, decoded once per page: AVIF first, WebP where AVIF does not decode. Drawn into the canvas rather
 * than shown as an <img>, so revealing it on hover can never turn into a late Largest Contentful Paint.
 */
let photo: Promise<ImageBitmap | null> | null = null;
export function loadPhoto(): Promise<ImageBitmap | null> {
  if (!photo) {
    const scale = window.devicePixelRatio > 1 ? "2x" : "1x";
    const get = async (ext: string) => {
      const res = await fetch(`/media/portrait/photo-${scale}.${ext}`);
      if (!res.ok) throw new Error(String(res.status));
      return createImageBitmap(await res.blob());
    };
    photo = get("avif")
      .catch(() => get("webp"))
      .catch(() => null);
  }
  return photo;
}

type Props = {
  size: PortraitSize;
  /** The CSS box the canvas sits in (reserved by the parent, so nothing moves when it draws). */
  width: number;
  height: number;
  /** Show the real photo (the squares flip away), or the squares. */
  reveal?: boolean;
  /** Start fetching the photo now, before it is asked for, so the reveal is instant. */
  prefetch?: boolean;
  /** Accessible name. Without one the canvas is decorative (aria-hidden). */
  label?: string;
  className?: string;
};

/** Vishal's pixel portrait on a canvas (docs/PORTRAIT.md). Lazy: import it with next/dynamic. */
export default function PixelPortrait({
  size,
  width,
  height,
  reveal = false,
  prefetch = false,
  label,
  className,
}: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  // Zooming the page changes the pixel density: the canvas is laid out again so squares stay on whole pixels.
  const [dpr, setDpr] = useState(1);
  // What the drawing needs between renders: how far the reveal is (0 = squares, 1 = photo), the photo once it has
  // loaded, and the current painter. The reveal runs in either direction from wherever it is.
  const live = useRef({
    progress: 0,
    raf: 0,
    photo: null as ImageBitmap | null,
    paint: null as (() => void) | null,
    // where the pointer is (CSS px in the canvas), while the hero's section effect has it leaning; squares only
    lean: null as { x: number; y: number } | null,
  });

  useEffect(() => {
    if (prefetch) void loadPhoto();
  }, [prefetch]);

  // Lay the canvas out for this size and pixel density, and paint the reveal where it is now.
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const grid = gridOf(size);
    const order = revealOrder(grid);
    const colors = levelColors();
    const background =
      getComputedStyle(document.documentElement).getPropertyValue("--bg").trim() || "#0d1117";
    const state = live.current;
    const density = window.devicePixelRatio || 1;
    const fit = fitGrid(grid.cols, grid.rows, width, height, density);
    canvas.width = fit.width;
    canvas.height = fit.height;
    canvas.style.width = `${fit.width / fit.dpr}px`;
    canvas.style.height = `${fit.height / fit.dpr}px`;
    state.paint = () => {
      const t = state.progress * REVEAL_MS;
      drawGrid(ctx, grid, fit, colors, {
        shown: state.progress > 0 ? (i) => flipShown(order[i]!, t) : undefined,
        under: state.progress > 0 ? state.photo : null,
        background,
        lean: state.progress > 0 ? null : state.lean,
      });
    };
    state.paint();
    // components/fx/hero.ts: lean toward the pointer (client x/y), or stand straight again (null)
    let leanRaf = 0;
    const onLean = (e: Event) => {
      const at = (e as CustomEvent<{ x: number; y: number } | null>).detail;
      const r = canvas.getBoundingClientRect();
      state.lean = at ? { x: at.x - r.left, y: at.y - r.top } : null;
      if (!leanRaf)
        leanRaf = requestAnimationFrame(() => {
          leanRaf = 0;
          state.paint?.();
        });
    };
    canvas.addEventListener(LEAN_EVENT, onLean);
    const mq = window.matchMedia(`(resolution: ${density}dppx)`);
    const onDensity = () => setDpr(window.devicePixelRatio || 1);
    mq.addEventListener("change", onDensity);
    return () => {
      mq.removeEventListener("change", onDensity);
      canvas.removeEventListener(LEAN_EVENT, onLean);
      cancelAnimationFrame(leanRaf);
      state.paint = null;
    };
  }, [size, width, height, dpr]);

  // Move toward the photo (once it has loaded: until then the squares stay) or back to the squares.
  useEffect(() => {
    const state = live.current;
    let cancelled = false;
    const go = (target: 0 | 1) => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        state.progress = target;
        state.paint?.();
        return;
      }
      let last = performance.now();
      const frame = (now: number) => {
        if (cancelled) return;
        const step = (now - last) / REVEAL_MS;
        last = now;
        state.progress =
          target > state.progress
            ? Math.min(target, state.progress + step)
            : Math.max(target, state.progress - step);
        state.paint?.();
        if (state.progress !== target) state.raf = requestAnimationFrame(frame);
      };
      state.raf = requestAnimationFrame(frame);
    };
    if (!reveal) go(0);
    else
      void loadPhoto().then((img) => {
        if (cancelled || !img) return;
        state.photo = img;
        go(1);
      });
    return () => {
      cancelled = true;
      cancelAnimationFrame(state.raf);
    };
  }, [reveal]);

  return (
    <canvas
      ref={ref}
      className={className}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    />
  );
}
