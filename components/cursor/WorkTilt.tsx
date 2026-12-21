"use client";

import { useEffect } from "react";
import { stepSpring, spring, type Spring } from "@/lib/cursor/physics";
import { tiltFor } from "@/lib/cursor/tilt";
import { requestTick, subscribePointer } from "@/lib/pointer/loop";

const TILT_SPRING = { stiffness: 170, damping: 22 };

type Box = { left: number; top: number; width: number; height: number };

export default function WorkTilt() {
  useEffect(() => {
    let active: HTMLElement | null = null;
    let box: Box | null = null;
    let goal = { x: 0, y: 0 };
    const s: Spring = spring(0, 0);
    let last = 0;
    let running = false;
    let settling: HTMLElement | null = null;

    const write = (el: HTMLElement) => {
      el.style.setProperty("--tilt-nx", (s.x / 100).toFixed(3));
      el.style.setProperty("--tilt-ny", (s.y / 100).toFixed(3));
    };
    const tick = (now: number) => {
      const dt = last ? now - last : 16;
      last = now;
      const settled = stepSpring(s, goal.x, goal.y, dt, TILT_SPRING);
      const el = active ?? settling;
      if (el) write(el);
      if (settled && !active && settling) {
        settling.removeAttribute("data-tilting");
        settling.style.removeProperty("--tilt-nx");
        settling.style.removeProperty("--tilt-ny");
        settling = null;
      }
      running = !settled;
      if (!running) last = 0;
      return running;
    };
    const run = () => {
      if (running) return;
      running = true;
      requestTick(tick);
    };
    const measure = (el: HTMLElement): Box => {
      const r = el.getBoundingClientRect();
      return { left: r.left, top: r.top, width: r.width, height: r.height };
    };
    const onScroll = () => {
      if (active) box = measure(active);
    };

    const off = subscribePointer((p) => {
      const next = p.type === "mouse" ? (p.target?.closest<HTMLElement>("[data-cursor-tilt]") ?? null) : null;
      if (next !== active) {
        if (active) {
          settling = active;
          goal = { x: 0, y: 0 };
        }
        active = next;
        if (active) {
          if (settling === active) settling = null;
          box = measure(active);
          active.setAttribute("data-tilting", "");
        }
        run();
      }
      if (!active || !box) return;
      const t = tiltFor(p.x, p.y, box);
      goal = { x: t.nx * 100, y: t.ny * 100 };
      run();
    });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      off();
      window.removeEventListener("scroll", onScroll);
      for (const el of [active, settling]) {
        el?.removeAttribute("data-tilting");
        el?.style.removeProperty("--tilt-nx");
        el?.style.removeProperty("--tilt-ny");
      }
    };
  }, []);
  return null;
}
