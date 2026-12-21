"use client";

import { useEffect, useRef, useState } from "react";
import { motionAllowed } from "@/lib/prefs";

type P = { x: number; y: number; age: number };

const angleAt = (x: number, y: number, t: number, seed: number) =>
  Math.sin(x * 0.0042 + seed) * 1.7 + Math.cos(y * 0.0051 - t * 0.00012 + seed * 0.5) * 1.5;

function colors() {
  const s = getComputedStyle(document.documentElement);
  const read = (k: string, f: string) => s.getPropertyValue(k).trim() || f;
  return {
    bg: read("--bg", "#0d1117"),
    text: read("--text", "#e3e9ef"),
    accent: read("--accent", "#45ad5c"),
  };
}

export default function FlowField() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointer = useRef<{ x: number; y: number; on: boolean }>({ x: 0, y: 0, on: false });
  const [seed, setSeed] = useState(() => Math.random() * 100);
  const [moving] = useState(() => motionAllowed());

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const c = colors();
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const w = el.clientWidth;
    const h = el.clientHeight;
    el.width = Math.round(w * dpr);
    el.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, w, h);
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const count = coarse || w < 700 ? 260 : 700;
    const spawn = (): P => ({ x: Math.random() * w, y: Math.random() * h, age: Math.random() * 200 });
    const ps = Array.from({ length: count }, spawn);

    const step = (t: number) => {
      const p0 = pointer.current;
      for (const p of ps) {
        let a = angleAt(p.x, p.y, t, seed);
        let near = false;
        if (p0.on) {
          const dx = p.x - p0.x;
          const dy = p.y - p0.y;
          const d = Math.hypot(dx, dy);
          if (d < 140) {
            a = Math.atan2(dy, dx) + Math.PI / 2;
            near = true;
          }
        }
        const nx = p.x + Math.cos(a) * 1.4;
        const ny = p.y + Math.sin(a) * 1.4;
        ctx.strokeStyle = near ? c.accent : c.text;
        ctx.globalAlpha = near ? 0.5 : 0.12;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(nx, ny);
        ctx.stroke();
        p.x = nx;
        p.y = ny;
        p.age++;
        if (p.x < 0 || p.x > w || p.y < 0 || p.y > h || p.age > 400) Object.assign(p, spawn(), { age: 0 });
      }
      ctx.globalAlpha = 1;
    };

    if (!moving) {
      for (let i = 0; i < 140; i++) step(i * 16);
      return;
    }
    let raf = 0;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (document.visibilityState !== "visible") return;
      ctx.globalAlpha = 0.04;
      ctx.fillStyle = c.bg;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
      step(t);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [seed, moving]);

  const track = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    pointer.current = { x: e.clientX - r.left, y: e.clientY - r.top, on: true };
  };

  return (
    <div className="flex flex-col gap-3">
      <canvas
        ref={canvas}
        onPointerMove={track}
        onPointerDown={track}
        onPointerLeave={() => (pointer.current.on = false)}
        role="img"
        aria-label="A field of thin lines drifting like wind. Moving the pointer stirs them into a slow whirl."
        data-cursor="aim"
        data-cursor-label="Stir"
        className="h-[60vh] min-h-80 w-full touch-none rounded-card border border-border"
      />
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setSeed(Math.random() * 100)}
          className="inline-flex min-h-9 items-center rounded-sm border border-border px-3 font-mono text-xs text-muted hover:border-border-2 hover:text-text pointer-coarse:min-h-11"
        >
          New field
        </button>
        <p className="text-xs text-muted">
          {moving
            ? "Move the pointer, or drag a finger, to stir the field."
            : "Motion is reduced, so this is a still picture. New field draws another."}
        </p>
      </div>
    </div>
  );
}
