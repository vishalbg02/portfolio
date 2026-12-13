"use client";

import { useEffect } from "react";
import portrait from "@/generated/portrait.json";
import { decodeGrid } from "@/lib/portrait/grid";
import {
  ASSEMBLE_MS,
  FIELD_LIMITS,
  assign,
  easeInOut,
  makeField,
  portraitTargets,
  progressOf,
  setMode,
  settled,
  step,
  type Field,
  type Pointer,
} from "@/lib/hero/field";
import { PREFS_EVENT } from "@/lib/prefs";
import { FIELD_READY, PIXEL_EVENT } from "@/lib/hero/events";

const SESSION_KEY = "hero:assembled";
const SETTLE_MS = 1600;
const TAP_MS = 320;
const grid = decodeGrid(portrait.grids.s36);

const hexRgb = (v: string): [number, number, number] => {
  const m = /^#?([0-9a-f]{6})$/i.exec(v.trim());
  if (!m) return [180, 255, 57];
  const n = parseInt(m[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

function palette() {
  const css = getComputedStyle(document.documentElement);
  const t = hexRgb(css.getPropertyValue("--text"));
  const a = hexRgb(css.getPropertyValue("--accent"));
  const rgb = (c: [number, number, number]) => `rgb(${c[0]},${c[1]},${c[2]})`;
  return [rgb(t), rgb(t), rgb(t), rgb(t), rgb(t), rgb(a)];
}

export default function HeroField() {
  useEffect(() => {
    const section = document.querySelector<HTMLElement>('section[data-scene="hero"]');
    const frameEl = document.querySelector<HTMLElement>("[data-portrait-frame]");
    if (!section || !frameEl) return;
    const phone = matchMedia("(max-width: 767.98px)").matches;
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.className = "hero-field";
    canvas.dataset.testid = "hero-field";
    section.prepend(canvas);
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) {
      canvas.remove();
      return;
    }
    const dpr = Math.min(devicePixelRatio || 1, phone ? 1.5 : 2);
    let colors = palette();
    let field: Field | null = null;
    let w = 0;
    let h = 0;
    const pointer: Pointer = { x: -9999, y: -9999, active: false };
    let raf = 0;
    let awakeUntil = 0;
    let last = performance.now();
    let visible = true;
    let pixelOn = false;
    const timers: number[] = [];

    const build = () => {
      const r = section.getBoundingClientRect();
      w = Math.round(r.width);
      h = Math.round(r.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const fr = frameEl.getBoundingClientRect();
      const frame = { x: fr.left - r.left, y: fr.top - r.top, w: fr.width, h: fr.height };
      const next = makeField(w, h, phone ? 22 : 20, phone ? FIELD_LIMITS.phone : FIELD_LIMITS.desktop);
      const { cell, targets } = portraitTargets(grid, frame);
      assign(next, targets, cell, frame);
      if (field?.mode === "portrait") setMode(next, "portrait", performance.now() - ASSEMBLE_MS * 2);
      field = next;
      wake(200);
    };

    const draw = (now: number) => {
      const f = field;
      if (!f) return;
      ctx.clearRect(0, 0, w, h);
      const buckets: number[][] = Array.from({ length: 36 }, () => []);
      for (let i = 0; i < f.n; i++) {
        const assigned = f.target[i]! >= 0;
        const p = assigned ? progressOf(f, i, now) : 0;
        const inPortrait = assigned && (f.mode === "portrait" ? p > 0 : p < 1);
        const t = inPortrait ? (f.mode === "portrait" ? easeInOut(p) : 1 - easeInOut(p)) : 0;
        const g = f.glow[i]!;
        let c: number;
        let a: number;
        if (inPortrait) {
          c = t < 0.98 && f.ts[i] === 4 && f.delay[i]! < 0.08 ? 5 : 1;
          a = Math.min(5, Math.round(t * f.ts[i]! * 1.1 + g * 1.5));
        } else {
          c = 0;
          a = Math.min(5, Math.round(f.level[i]! * 0.6 + g * 5));
        }
        buckets[c * 6 + a]!.push(i);
      }
      for (let b = 0; b < 36; b++) {
        const list = buckets[b]!;
        if (!list.length) continue;
        const c = Math.floor(b / 6);
        const a = b % 6;
        ctx.fillStyle = colors[c]!;
        ctx.globalAlpha = c === 0 ? 0.04 + a * 0.045 : c === 5 ? 0.55 : 0.08 + a * 0.16;
        for (const i of list) {
          const assigned = f.target[i]! >= 0;
          const p = assigned ? progressOf(f, i, now) : 0;
          const t = assigned ? (f.mode === "portrait" ? easeInOut(p) : 1 - easeInOut(p)) : 0;
          const s = phone ? 1.6 : 1.8;
          const size = s + (f.cell * 0.84 - s) * t;
          ctx.fillRect(f.x[i]! - size / 2, f.y[i]! - size / 2, size, size);
        }
      }
      ctx.globalAlpha = 1;
    };

    const loop = () => {
      raf = 0;
      if (!visible || document.hidden || !field) return;
      const now = performance.now();
      const dt = now - last;
      if (phone && dt < 30) {
        raf = requestAnimationFrame(loop);
        return;
      }
      last = now;
      step(field, now, pointer, Math.min(dt, 50));
      draw(now);
      if (now < awakeUntil || !settled(field, now)) raf = requestAnimationFrame(loop);
    };

    function wake(ms: number) {
      const now = performance.now();
      awakeUntil = Math.max(awakeUntil, now + ms);
      if (raf || !visible || document.hidden) return;
      last = now;
      raf = requestAnimationFrame(loop);
    }

    const pixel = (on: boolean) => {
      pixelOn = on;
      if (field) setMode(field, on ? "portrait" : "ambient", performance.now());
      frameEl.toggleAttribute("data-pixel", on);
      wake(SETTLE_MS);
    };

    const onPixel = (e: Event) => pixel((e as CustomEvent<{ on: boolean }>).detail.on);
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const r = section.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
      const was = pointer.active;
      pointer.active = pointer.y > -50 && pointer.y < h + 50;
      if (pointer.active || was) wake(SETTLE_MS);
    };
    const onLeave = () => {
      if (pointer.active) wake(SETTLE_MS);
      pointer.active = false;
    };
    const onVisibility = () => wake(200);
    const onTap = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return;
      const r = section.getBoundingClientRect();
      const y = e.clientY - r.top;
      if (y < 0 || y > h) return;
      pointer.x = e.clientX - r.left;
      pointer.y = y;
      pointer.active = true;
      wake(SETTLE_MS);
      timers.push(
        window.setTimeout(() => {
          pointer.active = false;
          wake(SETTLE_MS);
        }, TAP_MS),
      );
    };
    const onPrefs = () => {
      colors = palette();
      wake(200);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting;
      wake(200);
    });
    io.observe(section);
    const ro = new ResizeObserver(() => build());
    ro.observe(section);

    build();
    window.addEventListener(PIXEL_EVENT, onPixel);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onTap, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    window.addEventListener(PREFS_EVENT, onPrefs);
    document.addEventListener("visibilitychange", onVisibility);
    canvas.setAttribute("data-on", "");
    frameEl.setAttribute(FIELD_READY, "");
    wake(SETTLE_MS);

    const intro = (window as Window & { __intro?: { kind: string } }).__intro;
    let first = false;
    try {
      first = !sessionStorage.getItem(SESSION_KEY);
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {}
    if (first && intro?.kind !== "full" && window.scrollY < 80) {
      timers.push(window.setTimeout(() => pixel(true), 450));
      timers.push(
        window.setTimeout(
          () => {
            if (!frameEl.matches(":hover")) pixel(false);
          },
          450 + ASSEMBLE_MS + 700,
        ),
      );
    }

    return () => {
      timers.forEach(clearTimeout);
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener(PIXEL_EVENT, onPixel);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onTap);
      document.removeEventListener("pointerleave", onLeave);
      window.removeEventListener(PREFS_EVENT, onPrefs);
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.remove();
      frameEl.removeAttribute(FIELD_READY);
      if (pixelOn) frameEl.removeAttribute("data-pixel");
    };
  }, []);
  return null;
}
