"use client";

import { useEffect, useRef, useState } from "react";
import { AMBIENT_COLS, AMBIENT_ROWS, field, level } from "@/lib/ambient";
import { greetingFor } from "@/lib/hero/greeting";
import { motionAllowed } from "@/lib/prefs";

const FRAME_MS = 1000 / 30;

function readGrid(): string[] {
  const s = getComputedStyle(document.documentElement);
  return [0, 1, 2, 3, 4].map((i) => s.getPropertyValue(`--grid-${i}`).trim() || "#161b22");
}

function startSoundscape(): () => void {
  const ctx = new AudioContext();
  const master = ctx.createGain();
  master.gain.value = 0;
  master.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 3);
  master.connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const data = noise.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    data[i] = last * 3.5;
  }
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const low = ctx.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = 420;
  src.connect(low).connect(master);
  src.start();
  const pads = [110, 164.81, 220].map((f, i) => {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = f;
    const g = ctx.createGain();
    g.gain.value = 0.18 - i * 0.04;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.05 + i * 0.03;
    const depth = ctx.createGain();
    depth.gain.value = 0.08;
    lfo.connect(depth).connect(g.gain);
    osc.connect(g).connect(master);
    osc.start();
    lfo.start();
    return [osc, lfo];
  });
  return () => {
    master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4);
    window.setTimeout(() => {
      src.stop();
      for (const [o, l] of pads) {
        o!.stop();
        l!.stop();
      }
      void ctx.close();
    }, 450);
  };
}

export default function Ambient({ onClose }: { onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const stopSound = useRef<(() => void) | null>(null);
  const [sound, setSound] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [idle, setIdle] = useState(false);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    root.current?.focus();
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
      stopSound.current?.();
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => null);
      prev?.focus?.();
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !root.current) return;
      const items = [...root.current.querySelectorAll<HTMLElement>("button")];
      if (!items.length) return;
      const at = items.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey ? (at <= 0 ? items.length - 1 : at - 1) : at === items.length - 1 ? 0 : at + 1;
      e.preventDefault();
      items[next]!.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 10_000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    let timer = window.setTimeout(() => setIdle(true), 3000);
    const wake = () => {
      setIdle(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIdle(true), 3000);
    };
    window.addEventListener("pointermove", wake);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointermove", wake);
    };
  }, []);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const colors = readGrid();
    const moving = motionAllowed();
    const festive = document.documentElement.dataset.season === "december";
    const flakes = Array.from({ length: festive && moving ? 14 : 0 }, (_, i) => ({
      x: (i * 0.137 + 0.05) % 1,
      y: (i * 0.291) % 1,
      v: 0.004 + (i % 5) * 0.0012,
    }));
    let raf = 0;
    let last = 0;
    const draw = (ms: number) => {
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (el.width !== Math.round(w * dpr)) {
        el.width = Math.round(w * dpr);
        el.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const cell = Math.min(w / (AMBIENT_COLS + 2), h / (AMBIENT_ROWS + 4));
      const gap = cell * 0.22;
      const left = (w - cell * AMBIENT_COLS) / 2;
      const top = (h - cell * AMBIENT_ROWS) / 2;
      const t = ms / 1000;
      for (let y = 0; y < AMBIENT_ROWS; y++)
        for (let x = 0; x < AMBIENT_COLS; x++) {
          ctx.fillStyle = colors[level(field(x, y, t))]!;
          ctx.beginPath();
          ctx.roundRect(left + x * cell, top + y * cell, cell - gap, cell - gap, cell * 0.18);
          ctx.fill();
        }
      ctx.fillStyle = colors[1]!;
      for (const f of flakes) {
        f.y = (f.y + f.v / 30) % 1;
        const s = cell * 0.22;
        ctx.fillRect(f.x * w, f.y * h, s, s);
      }
    };
    if (!moving) {
      draw(0);
      return;
    }
    const loop = (ms: number) => {
      raf = requestAnimationFrame(loop);
      if (document.visibilityState !== "visible" || ms - last < FRAME_MS) return;
      last = ms;
      draw(ms);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const toggleSound = () => {
    if (sound) {
      stopSound.current?.();
      stopSound.current = null;
      setSound(false);
      return;
    }
    try {
      stopSound.current = startSoundscape();
      setSound(true);
    } catch {
      setSound(false);
    }
  };

  const fullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => null);
    else void root.current?.requestFullscreen?.().catch(() => null);
  };

  const time = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" }).format(now);
  const control =
    "inline-flex min-h-9 items-center rounded-sm border border-border px-3 font-mono text-xs text-muted transition-colors hover:border-border-2 hover:text-text pointer-coarse:min-h-11";

  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label="Ambient mode"
      tabIndex={-1}
      data-testid="ambient"
      data-idle={idle || undefined}
      className="ambient fixed inset-0 z-[96] flex flex-col bg-bg outline-none"
    >
      <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full" />
      <div className="ambient-ui relative mt-auto flex flex-wrap items-end justify-between gap-4 p-6 md:p-10">
        <div>
          <p className="font-mono text-4xl text-text tabular-nums md:text-6xl">{time}</p>
          <p className="mt-2 text-sm text-muted">
            {greetingFor(now.getHours())}
            {greetingFor(now.getHours()).endsWith("?") ? "" : "."} Stay as long as you like.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={sound} onClick={toggleSound} className={control}>
            {sound ? "Soundscape on" : "Soundscape off"}
          </button>
          <button type="button" onClick={fullscreen} className={control}>
            Full screen
          </button>
          <button type="button" onClick={onClose} className={control}>
            Leave <span className="ml-1.5 opacity-70">Esc</span>
          </button>
        </div>
      </div>
    </div>
  );
}
