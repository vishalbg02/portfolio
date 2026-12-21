"use client";

import { useCallback, useEffect, useRef } from "react";
import type { Palette } from "@/lib/arcade/canvas";
import { GAMES } from "@/lib/arcade/games";
import {
  GROUND,
  PLAYER_SIZE,
  PLAYER_X,
  RUN_H,
  RUN_W,
  newRun,
  requestJump,
  runScore,
  stepRun,
  type Obstacle,
  type RunState,
} from "@/lib/arcade/runner";
import { play } from "@/lib/sound";
import { cursorProps } from "../cursor";
import type { GameProps } from "../types";
import { useCanvasGame, useThrottled } from "../useCanvasGame";

const FONT = "ui-monospace, SFMono-Regular, Menlo, monospace";
const JUMP_KEYS = new Set([" ", "Spacebar", "ArrowUp", "w", "W"]);
const STOPPED_BY: Record<string, string> = {
  conflict: "a merge conflict stopped it",
  test: "a failing test stopped it",
  null: "it ran into a null pointer",
  check: "it stopped",
};

function drawThing(ctx: CanvasRenderingContext2D, p: Palette, t: Obstacle) {
  ctx.lineWidth = 2;
  ctx.font = `10px ${FONT}`;
  ctx.textAlign = "center";
  switch (t.kind) {
    case "conflict":
      ctx.fillStyle = p.bg;
      ctx.strokeStyle = p.danger;
      ctx.fillRect(t.x, t.y, t.w, t.h);
      ctx.strokeRect(t.x + 1, t.y + 1, t.w - 2, t.h - 2);
      ctx.fillStyle = p.danger;
      ctx.fillText("<<<", t.x + t.w / 2, t.y + 12);
      ctx.fillText(">>>", t.x + t.w / 2, t.y + t.h - 5);
      break;
    case "test":
      ctx.strokeStyle = p.danger;
      ctx.strokeRect(t.x + 1, t.y + 1, t.w - 2, t.h - 2);
      ctx.beginPath();
      ctx.moveTo(t.x + 6, t.y + 6);
      ctx.lineTo(t.x + t.w - 6, t.y + t.h - 6);
      ctx.moveTo(t.x + t.w - 6, t.y + 6);
      ctx.lineTo(t.x + 6, t.y + t.h - 6);
      ctx.stroke();
      break;
    case "null":
      ctx.strokeStyle = p.warning;
      ctx.beginPath();
      ctx.roundRect(t.x + 1, t.y + 1, t.w - 2, t.h - 2, 4);
      ctx.stroke();
      ctx.fillStyle = p.warning;
      ctx.fillText("null", t.x + t.w / 2, t.y + 13);
      break;
    case "check":
      ctx.fillStyle = p.accent;
      ctx.beginPath();
      ctx.arc(t.x + t.w / 2, t.y + t.h / 2, t.w / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p.bg;
      ctx.beginPath();
      ctx.moveTo(t.x + 5, t.y + 10);
      ctx.lineTo(t.x + 9, t.y + 14);
      ctx.lineTo(t.x + 15, t.y + 6);
      ctx.stroke();
      break;
  }
  ctx.textAlign = "left";
}

function draw(ctx: CanvasRenderingContext2D, p: Palette, s: RunState) {
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, RUN_W, RUN_H);
  ctx.strokeStyle = p.border2;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, GROUND + 0.5);
  ctx.lineTo(RUN_W, GROUND + 0.5);
  ctx.stroke();
  ctx.fillStyle = p.border;
  const shift = s.calm ? 0 : s.distance % 40;
  for (let x = -shift; x < RUN_W; x += 40) ctx.fillRect(x, GROUND + 10, 14, 1);
  for (let x = -((s.distance * 0.3) % 160); x < RUN_W; x += 160) ctx.fillRect(x + 40, 44, 22, 1);

  for (const t of s.things) drawThing(ctx, p, t);

  const x = PLAYER_X;
  const y = s.y;
  const n = PLAYER_SIZE;
  ctx.fillStyle = p.text;
  ctx.beginPath();
  ctx.moveTo(x, y + 6);
  ctx.lineTo(x + n - 8, y + 6);
  ctx.lineTo(x + n, y + n / 2);
  ctx.lineTo(x + n - 8, y + n - 6);
  ctx.lineTo(x, y + n - 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = p.bg;
  ctx.fillRect(x + n - 13, y + n / 2 - 3, 5, 6);
  ctx.fillStyle = p.text;
  ctx.beginPath();
  ctx.moveTo(x + 2, y + 6);
  ctx.lineTo(x - 4, y);
  ctx.lineTo(x + 8, y + 6);
  ctx.moveTo(x + 2, y + n - 6);
  ctx.lineTo(x - 4, y + n);
  ctx.lineTo(x + 8, y + n - 6);
  ctx.fill();
  ctx.fillStyle = p.accent;
  ctx.beginPath();
  ctx.moveTo(x - 1, y + n / 2 - 4);
  ctx.lineTo(x - 9, y + n / 2);
  ctx.lineTo(x - 1, y + n / 2 + 4);
  ctx.fill();

  ctx.fillStyle = p.muted;
  ctx.font = `12px ${FONT}`;
  ctx.textAlign = "right";
  ctx.fillText(String(runScore(s)).padStart(5, "0"), RUN_W - 16, 26);
  ctx.textAlign = "left";
  ctx.fillText(`deploy #${Math.floor(s.distance / 1000) + 1}`, 16, 26);
}

export default function DeployRunner({ paused, calm, onHud, onOver }: GameProps) {
  const state = useRef<RunState>(newRun(calm));
  const down = useRef(false);
  const over = useRef(false);
  const hud = useThrottled(onHud, 200);

  const jump = useCallback(() => {
    if (state.current.done) return;
    if (state.current.onGround) play("tick");
    state.current = requestJump(state.current);
  }, []);

  const { canvasRef, boxRef } = useCanvasGame({
    width: RUN_W,
    height: RUN_H,
    paused,
    step: (dt) => {
      const before = state.current.checks;
      state.current = stepRun(state.current, dt, { down: down.current });
      const s = state.current;
      if (s.checks > before) play("tap");
      hud([
        { label: "Score", value: runScore(s).toLocaleString("en-US") },
        { label: "Checks", value: String(s.checks) },
        { label: "Speed", value: `${Math.round(s.speed)}` },
      ]);
      if (s.done && !over.current) {
        over.current = true;
        onOver({
          score: runScore(s),
          lines: [
            `${Math.floor(s.distance / 10).toLocaleString("en-US")} for distance, plus ${s.checks} ${s.checks === 1 ? "check" : "checks"} × 50`,
            `Lasted ${Math.round(s.time / 1000)} s in the pipeline, until ${STOPPED_BY[s.hitBy ?? "conflict"]}`,
          ],
        });
      }
    },
    draw: (ctx, p) => draw(ctx, p, state.current),
  });

  useEffect(() => {
    if (paused) return;
    canvasRef.current?.focus();
    const onDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (JUMP_KEYS.has(e.key)) {
        e.preventDefault();
        if (!e.repeat) jump();
      } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
        e.preventDefault();
        down.current = true;
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") down.current = false;
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      down.current = false;
    };
  }, [paused, jump, canvasRef]);

  return (
    <div
      ref={boxRef}
      className="grid min-h-0 flex-1 touch-none place-items-center p-3 select-none"
      onPointerDown={(e) => {
        if (paused || (e.target as Element).closest("button")) return;
        e.preventDefault();
        jump();
      }}
      {...cursorProps(GAMES.runner.pointer)}
    >
      <canvas
        ref={canvasRef}
        tabIndex={0}
        role="img"
        aria-label="Deploy Runner. Space, the up arrow or a tap jumps; the down arrow drops faster."
        className="rounded-sm border border-border focus-visible:outline-2 focus-visible:outline-accent"
      />
    </div>
  );
}
