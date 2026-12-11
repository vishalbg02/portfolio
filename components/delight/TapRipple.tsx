"use client";

import { useEffect, useRef } from "react";
import { TrailField, levelFor } from "@/lib/hero/trail";

/** A 5 × 5 ripple of squares, 10 px with a 3 px gap like the site's contribution squares. */
const N = 5;
const CELL = 10;
const PITCH = 13;

/**
 * Touch and pen only: a tap anywhere below the hero plays a small ring of contribution squares from where the finger
 * landed (the hero trail's ripple, lib/hero/trail.ts; the hero plays its own, bigger one). A fixed canvas the taps pass straight through; nothing for a mouse, and
 * CursorHost never mounts it under reduced motion.
 */
export default function TapRipple() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const taps: { x: number; y: number; field: TrailField }[] = [];
    let raf = 0;
    let last = 0;
    let colors: string[] = [];
    const size = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(innerWidth * dpr);
      canvas.height = Math.round(innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();
    const frame = (now: number) => {
      raf = 0;
      const dt = last ? now - last : 16;
      last = now;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      for (let t = taps.length - 1; t >= 0; t--) {
        const tap = taps[t]!;
        tap.field.step(dt, now);
        if (tap.field.idle) {
          taps.splice(t, 1);
          continue;
        }
        const x0 = tap.x - (N * PITCH - (PITCH - CELL)) / 2;
        const y0 = tap.y - (N * PITCH - (PITCH - CELL)) / 2;
        for (let row = 0; row < N; row++)
          for (let col = 0; col < N; col++) {
            const level = levelFor(tap.field.intensityAt(col, row));
            if (!level) continue;
            ctx.fillStyle = colors[level]!;
            ctx.beginPath();
            ctx.roundRect(x0 + col * PITCH, y0 + row * PITCH, CELL, CELL, 2);
            ctx.fill();
          }
      }
      if (taps.length) raf = requestAnimationFrame(frame);
      else last = 0;
    };
    const tap = (e: PointerEvent) => {
      if (e.pointerType === "mouse" || !e.isPrimary) return;
      // the hero answers taps with its own, bigger ripple (TrailCanvas): one ripple per tap
      const hero = document.querySelector('[data-testid="hero-trail"]')?.parentElement;
      if (hero && e.target instanceof Node && hero.contains(e.target)) return;
      if (!colors.length) {
        const css = getComputedStyle(document.documentElement);
        colors = [0, 1, 2, 3, 4].map((l) => css.getPropertyValue(`--grid-${l}`).trim() || "#39d353");
      }
      const field = new TrailField(N, N);
      field.ripple(N / 2, N / 2, performance.now(), N / 2 + 1);
      taps.push({ x: e.clientX, y: e.clientY, field });
      canvas.dataset.taps = String(Number(canvas.dataset.taps ?? 0) + 1);
      if (!raf) raf = requestAnimationFrame(frame);
    };
    window.addEventListener("pointerdown", tap, { passive: true });
    window.addEventListener("resize", size, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", tap);
      window.removeEventListener("resize", size);
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      data-testid="tap-ripple"
      className="pointer-events-none fixed inset-0 z-[90] size-full"
    />
  );
}
