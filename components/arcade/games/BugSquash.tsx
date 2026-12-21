"use client";

import { useCallback, useEffect, useRef } from "react";
import type { Palette } from "@/lib/arcade/canvas";
import { toWorld } from "@/lib/arcade/canvas";
import { GAMES } from "@/lib/arcade/games";
import {
  KINDS,
  LANES,
  LIVES,
  PROD_Y,
  ROUND_MS,
  SQUASH_H,
  SQUASH_W,
  hitAt,
  hitLane,
  laneX,
  multiplier,
  newSquash,
  stepSquash,
  type Bug,
  type SquashState,
} from "@/lib/arcade/squash";
import { haptic } from "@/lib/haptics";
import { play } from "@/lib/sound";
import { cursorProps } from "../cursor";
import type { GameProps } from "../types";
import { useCanvasGame, useThrottled } from "../useCanvasGame";

const FONT = "ui-monospace, SFMono-Regular, Menlo, monospace";
const LANE_KEYS: Record<string, number> = { "1": 0, "2": 1, "3": 2, "4": 3, "5": 4 };

function drawBug(ctx: CanvasRenderingContext2D, p: Palette, b: Bug, t: number, calm: boolean) {
  const x = laneX(b.lane);
  const { r } = KINDS[b.kind];
  const color =
    b.kind === "decoy" ? p.accent : b.kind === "fast" ? p.warning : b.kind === "armored" ? p.text : p.danger;
  const sway = calm ? 0 : Math.sin(t / 90 + b.wiggle) * 2.5;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  if (b.kind !== "decoy")
    for (const side of [-1, 1])
      for (const k of [-0.55, 0, 0.55]) {
        ctx.beginPath();
        ctx.moveTo(x + side * r * 0.6, b.y + k * r);
        ctx.lineTo(x + side * (r + 6), b.y + k * r + side * sway * (k === 0 ? 1 : -1));
        ctx.stroke();
      }
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, b.y, r, 0, Math.PI * 2);
  ctx.fill();
  if (b.kind === "armored") {
    ctx.strokeStyle = p.bg;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, b.y, r - 5, 0, Math.PI * 2);
    ctx.stroke();
    if (b.hp === 1) {
      ctx.beginPath();
      ctx.moveTo(x - r * 0.5, b.y - r * 0.3);
      ctx.lineTo(x + r * 0.1, b.y + r * 0.1);
      ctx.lineTo(x + r * 0.5, b.y - r * 0.4);
      ctx.stroke();
    }
  }
  ctx.fillStyle = p.bg;
  if (b.kind === "decoy") {
    ctx.strokeStyle = p.bg;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x - 6, b.y);
    ctx.lineTo(x - 1.5, b.y + 4.5);
    ctx.lineTo(x + 6.5, b.y - 5);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(x, b.y + r * 0.55, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }
}

function draw(ctx: CanvasRenderingContext2D, p: Palette, s: SquashState) {
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, SQUASH_W, SQUASH_H);
  ctx.fillStyle = p.surface;
  ctx.fillRect(0, 0, SQUASH_W, 44);
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, SQUASH_W - 1, SQUASH_H - 1);
  ctx.beginPath();
  ctx.moveTo(0, 44.5);
  ctx.lineTo(SQUASH_W, 44.5);
  ctx.stroke();
  ctx.fillStyle = p.muted;
  ctx.font = `12px ${FONT}`;
  ctx.fillText("dashboard · staging", 14, 27);
  ctx.textAlign = "right";
  ctx.fillText(`${Math.max(0, Math.ceil((ROUND_MS - s.time) / 1000))}s`, SQUASH_W - 14, 27);
  ctx.textAlign = "left";

  ctx.fillStyle = p.surface;
  for (let row = 0; row < 7; row++) {
    const y = 66 + row * 56;
    ctx.fillRect(16, y, SQUASH_W - 32, 10);
    ctx.fillRect(16, y + 18, (SQUASH_W - 32) * (0.4 + ((row * 37) % 50) / 100), 8);
  }
  ctx.strokeStyle = p.border;
  ctx.setLineDash([3, 5]);
  for (let l = 1; l < LANES; l++) {
    const x = (SQUASH_W / LANES) * l;
    ctx.beginPath();
    ctx.moveTo(x, 50);
    ctx.lineTo(x, PROD_Y);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  for (const b of s.bugs) drawBug(ctx, p, b, s.time, s.calm);

  for (const m of s.marks) {
    const fade = 1 - m.age / 420;
    ctx.globalAlpha = Math.max(0, fade);
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = "center";
    if (m.kind === "squash") {
      ctx.strokeStyle = p.muted;
      ctx.lineWidth = 1.5;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(m.x + Math.cos(a) * 6, m.y + Math.sin(a) * 6);
        ctx.lineTo(m.x + Math.cos(a) * 14, m.y + Math.sin(a) * 14);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = m.kind === "ship" ? p.accent : m.kind === "miss" ? p.danger : p.danger;
      const text =
        m.kind === "miss"
          ? "−25 that was a feature"
          : m.kind === "ship"
            ? "+5 feature shipped"
            : "bug in production";
      ctx.fillText(text, Math.min(SQUASH_W - 70, Math.max(70, m.x)), m.y - 12 - m.age / 30);
    }
    ctx.textAlign = "left";
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = p.surface2;
  ctx.fillRect(0, PROD_Y, SQUASH_W, SQUASH_H - PROD_Y);
  ctx.strokeStyle = p.border2;
  ctx.beginPath();
  ctx.moveTo(0, PROD_Y + 0.5);
  ctx.lineTo(SQUASH_W, PROD_Y + 0.5);
  ctx.stroke();
  ctx.fillStyle = p.muted;
  ctx.font = `11px ${FONT}`;
  ctx.fillText("production", 14, PROD_Y + 30);
  for (let i = 0; i < LIVES; i++) {
    ctx.fillStyle = i < s.lives ? p.accent : p.border2;
    ctx.fillRect(SQUASH_W - 20 - i * 16, PROD_Y + 21, 10, 10);
  }
  ctx.fillStyle = p.muted;
  ctx.textAlign = "center";
  for (let l = 0; l < LANES; l++) ctx.fillText(String(l + 1), laneX(l), PROD_Y - 8);
  ctx.textAlign = "left";
}

export default function BugSquash({ paused, calm, onHud, onOver }: GameProps) {
  const state = useRef<SquashState>(newSquash(calm));
  const over = useRef(false);
  const hud = useThrottled(onHud);

  const report = useCallback(
    (force = false) => {
      const s = state.current;
      hud(
        [
          { label: "Score", value: s.score.toLocaleString("en-US") },
          { label: "Combo", value: `×${multiplier(s.combo)}` },
          { label: "Lives", value: `${s.lives}/${LIVES}` },
        ],
        force,
      );
    },
    [hud],
  );

  const finish = useCallback(() => {
    if (over.current) return;
    over.current = true;
    const s = state.current;
    onOver({
      score: s.score,
      lines: [
        `${s.squashed} ${s.squashed === 1 ? "bug" : "bugs"} squashed, ${s.escaped} reached production`,
        ...(s.best > 1 ? [`Best combo: ${s.best} in a row (×${multiplier(s.best)})`] : []),
      ],
    });
  }, [onOver]);

  const apply = useCallback(
    (next: SquashState) => {
      const prev = state.current;
      state.current = next;
      if (next.squashed > prev.squashed) {
        play("tap");
        haptic(6);
      } else if (next.score < prev.score) play("click");
      report(true);
    },
    [report],
  );

  const { canvasRef, boxRef } = useCanvasGame({
    width: SQUASH_W,
    height: SQUASH_H,
    paused,
    step: (dt) => {
      state.current = stepSquash(state.current, dt);
      report();
      if (state.current.done) finish();
    },
    draw: (ctx, p) => draw(ctx, p, state.current),
  });

  useEffect(() => {
    if (paused) return;
    canvasRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      const lane = LANE_KEYS[e.key];
      if (lane === undefined || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      apply(hitLane(state.current, lane));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [paused, apply, canvasRef]);

  return (
    <div ref={boxRef} className="grid min-h-0 flex-1 place-items-center p-3">
      <canvas
        ref={canvasRef}
        tabIndex={0}
        role="img"
        aria-label="Bug Squash board. Keys 1 to 5 squash the lowest bug in each lane."
        className="touch-none rounded-sm focus-visible:outline-2 focus-visible:outline-accent"
        {...cursorProps(GAMES.squash.pointer)}
        onPointerDown={(e) => {
          if (paused) return;
          const c = canvasRef.current;
          if (!c) return;
          const w = toWorld(c, e.clientX, e.clientY, SQUASH_W, SQUASH_H);
          apply(hitAt(state.current, w.x, w.y));
        }}
      />
    </div>
  );
}
