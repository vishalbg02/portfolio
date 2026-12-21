"use client";

import { useEffect, useRef } from "react";
import { readPalette, sizeCanvas, type Palette } from "@/lib/arcade/canvas";
import { startLoop } from "@/lib/arcade/loop";

export type CanvasGame = {
  width: number;
  height: number;
  paused: boolean;
  step: (dtMs: number) => void;
  draw: (ctx: CanvasRenderingContext2D, palette: Palette) => void;
};

export function useCanvasGame(game: CanvasGame) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const latest = useRef(game);
  const palette = useRef<Palette | null>(null);

  useEffect(() => {
    latest.current = game;
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const box = boxRef.current;
    if (!canvas || !box) return;
    palette.current = readPalette();
    const paint = () => {
      const ctx = canvas.getContext("2d");
      if (ctx && palette.current) latest.current.draw(ctx, palette.current);
    };
    const fit = () => {
      const cs = getComputedStyle(box);
      const w = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const h = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      sizeCanvas(canvas, Math.max(40, w), Math.max(40, h), latest.current.width, latest.current.height);
      paint();
    };
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    const mo = new MutationObserver(() => {
      palette.current = readPalette();
      paint();
    });
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "data-contrast"],
    });
    fit();
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, []);

  useEffect(() => {
    if (game.paused) return;
    const canvas = canvasRef.current;
    return startLoop(() => ({
      step: (dt) => latest.current.step(dt),
      render: () => {
        const ctx = canvas?.getContext("2d");
        if (ctx && palette.current) latest.current.draw(ctx, palette.current);
      },
    }));
  }, [game.paused]);

  return { canvasRef, boxRef };
}

export function useThrottled<T>(fn: (v: T) => void, ms = 120) {
  const last = useRef(0);
  return (v: T, force = false) => {
    const now = performance.now();
    if (!force && now - last.current < ms) return;
    last.current = now;
    fn(v);
  };
}
