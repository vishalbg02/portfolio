"use client";

import { useCallback, useEffect, useRef } from "react";
import type { Palette } from "@/lib/arcade/canvas";
import {
  BRANCH_COLS,
  BRANCH_ROWS,
  branchTick,
  newBranch,
  stepBranch,
  type BranchState,
} from "@/lib/arcade/branch";
import { GAMES } from "@/lib/arcade/games";
import { turn, type Dir } from "@/lib/games/snake";
import { play } from "@/lib/sound";
import { quiet } from "../styles";
import { cursorProps } from "../cursor";
import type { GameProps } from "../types";
import { useCanvasGame } from "../useCanvasGame";

const CELL = 20;
const W = BRANCH_COLS * CELL;
const H = BRANCH_ROWS * CELL;
const SWIPE = 24;
const KEYS: Record<string, Dir> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  w: "up",
  s: "down",
  a: "left",
  d: "right",
  W: "up",
  S: "down",
  A: "left",
  D: "right",
};
const ENDINGS = {
  conflict: "Ran into a merge conflict",
  wall: "Ran off the edge of the repo",
  self: "Ran into its own history",
};

const centre = (v: number) => v * CELL + CELL / 2;

function draw(ctx: CanvasRenderingContext2D, p: Palette, s: BranchState) {
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = p.border;
  for (let x = 0; x < BRANCH_COLS; x++)
    for (let y = 0; y < BRANCH_ROWS; y++) ctx.fillRect(centre(x) - 1, centre(y) - 1, 2, 2);
  ctx.strokeStyle = p.border2;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, W - 1, H - 1);

  for (const c of s.conflicts) {
    const x = c.x * CELL;
    const y = c.y * CELL;
    ctx.strokeStyle = p.danger;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x + 3, y + 3, CELL - 6, CELL - 6);
    ctx.beginPath();
    for (const dy of [7, 10, 13]) {
      ctx.moveTo(x + 6, y + dy);
      ctx.lineTo(x + CELL - 6, y + dy);
    }
    ctx.stroke();
  }

  if (s.food) {
    ctx.strokeStyle = p.text;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(centre(s.food.x), centre(s.food.y), 5.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(centre(s.food.x) - 9, centre(s.food.y));
    ctx.lineTo(centre(s.food.x) - 5.5, centre(s.food.y));
    ctx.moveTo(centre(s.food.x) + 5.5, centre(s.food.y));
    ctx.lineTo(centre(s.food.x) + 9, centre(s.food.y));
    ctx.stroke();
  }

  ctx.strokeStyle = p.accent;
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  s.snake.forEach((q, i) =>
    i === 0 ? ctx.moveTo(centre(q.x), centre(q.y)) : ctx.lineTo(centre(q.x), centre(q.y)),
  );
  ctx.stroke();
  s.snake.forEach((q, i) => {
    ctx.beginPath();
    ctx.arc(centre(q.x), centre(q.y), i === 0 ? 7 : 4.5, 0, Math.PI * 2);
    ctx.fillStyle = i === 0 ? p.accent : p.bg;
    ctx.fill();
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
  });
  ctx.fillStyle = p.muted;
  ctx.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
  const head = s.snake[0]!;
  ctx.fillText("HEAD", Math.min(W - 30, centre(head.x) + 10), Math.max(12, centre(head.y) - 10));
}

export default function BranchSnake({ paused, calm, onHud, onOver }: GameProps) {
  const state = useRef<BranchState>(newBranch());
  const wait = useRef(0);
  const over = useRef(false);
  const swipe = useRef<{ x: number; y: number } | null>(null);

  const steer = useCallback((d: Dir) => {
    state.current = { ...state.current, ...turn(state.current, d) };
  }, []);

  const { canvasRef, boxRef } = useCanvasGame({
    width: W,
    height: H,
    paused,
    step: (dt) => {
      wait.current += dt;
      const s = state.current;
      const every = branchTick(s.score, calm);
      if (wait.current < every || !s.alive) return;
      wait.current -= every;
      const next = stepBranch(s);
      state.current = next;
      if (next.score > s.score) play("tap");
      if (next.score !== s.score || next.conflicts.length !== s.conflicts.length || !next.alive)
        onHud([
          { label: "Commits", value: String(next.score) },
          { label: "Conflicts", value: String(next.conflicts.length) },
        ]);
      if (!next.alive && !over.current) {
        over.current = true;
        onOver({
          score: next.score,
          lines: [
            `${next.score} ${next.score === 1 ? "commit" : "commits"} on the branch`,
            next.won ? "Filled the whole repo. Ship it." : ENDINGS[next.crashed ?? "wall"],
          ],
        });
      }
    },
    draw: (ctx, p) => draw(ctx, p, state.current),
  });

  useEffect(() => {
    onHud([
      { label: "Commits", value: "0" },
      { label: "Conflicts", value: "0" },
    ]);
  }, [onHud]);

  useEffect(() => {
    if (paused) return;
    canvasRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      const d = KEYS[e.key];
      if (!d || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      steer(d);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [paused, steer, canvasRef]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={boxRef}
        className="grid min-h-0 flex-1 touch-none place-items-center p-3 select-none"
        {...cursorProps(GAMES.snake.pointer)}
        onPointerDown={(e) => {
          swipe.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          const from = swipe.current;
          swipe.current = null;
          if (!from || paused) return;
          const dx = e.clientX - from.x;
          const dy = e.clientY - from.y;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
          steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
        }}
      >
        <canvas
          ref={canvasRef}
          tabIndex={0}
          role="img"
          aria-label="Branch Snake board. Arrow keys or WASD turn the branch."
          className="rounded-sm focus-visible:outline-2 focus-visible:outline-accent"
        />
      </div>
      <div
        className="hidden justify-center gap-2 pb-3 pointer-coarse:flex"
        aria-label="Direction pad"
        role="group"
      >
        {(
          [
            ["left", "←"],
            ["up", "↑"],
            ["down", "↓"],
            ["right", "→"],
          ] as Array<[Dir, string]>
        ).map(([d, glyph]) => (
          <button
            key={d}
            type="button"
            className={`${quiet} w-14 text-base`}
            aria-label={`Turn ${d}`}
            onClick={() => steer(d)}
          >
            {glyph}
          </button>
        ))}
      </div>
    </div>
  );
}
