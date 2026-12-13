"use client";

import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/utils/cn";
import { toast } from "@/lib/toast";
import { cellAt, COLOR_NAMES, place, WALL_COLORS, WALL_H, WALL_W, type WallState } from "@/lib/wall/shared";

const NEXT_KEY = "wall:next";
const POLL_MS = 30_000;
const POLL_FOR_MS = 10 * 60_000;
const CELL = 20;
const BOARD_BG = "#0d1117";
const GRID_LINE = "#161b22";

const readNext = () => {
  try {
    return Number(window.localStorage.getItem(NEXT_KEY) ?? 0) || 0;
  } catch {
    return 0;
  }
};
const writeNext = (at: number) => {
  try {
    window.localStorage.setItem(NEXT_KEY, String(at));
  } catch {
    return;
  }
};

const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export default function PixelWall() {
  const [state, setState] = useState<WallState | null>(null);
  const [failed, setFailed] = useState(false);
  const [color, setColor] = useState(4);
  const [cursor, setCursor] = useState({ x: Math.floor(WALL_W / 2), y: Math.floor(WALL_H / 2) });
  const [nextAt, setNextAt] = useState(readNext);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState("");

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/wall");
      if (!r.ok) throw new Error(String(r.status));
      setState((await r.json()) as WallState);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    const started = Date.now();
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible" && Date.now() - started < POLL_FOR_MS) void load();
    }, POLL_MS);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(t);
    };
  }, [load]);

  useEffect(() => {
    if (nextAt <= now) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [nextAt, now]);

  const waiting = nextAt > now;
  const open = state?.enabled === true && !state.frozen;

  const put = async (x: number, y: number) => {
    if (!state?.enabled || state.frozen || busy) return;
    if (waiting) {
      setSaid(`Your next pixel is ready in ${clock(nextAt - now)}.`);
      return;
    }
    setBusy(true);
    try {
      const r = await fetch("/api/wall", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ x, y, c: color }),
      });
      const body = (await r.json().catch(() => ({}))) as { retryAfterSec?: number; error?: string };
      const wait = Date.now() + (body.retryAfterSec ?? 120) * 1000;
      if (r.ok) {
        setState({ ...state, cells: place(state.cells, { x, y, c: color }) });
        setSaid(`Placed ${COLOR_NAMES[color]} at row ${y + 1}, column ${x + 1}.`);
        setNextAt(wait);
        writeNext(wait);
      } else if (r.status === 429) {
        setNextAt(wait);
        writeNext(wait);
        setSaid(body.error === "busy" ? "The wall is busy. Try again soon." : "Still cooling down.");
      } else {
        toast.error("The wall didn't take that pixel.");
      }
      setNow(Date.now());
    } catch {
      toast.error("Couldn't reach the wall.");
    } finally {
      setBusy(false);
    }
  };

  const onKey = (e: React.KeyboardEvent) => {
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const m = moves[e.key];
    if (m) {
      e.preventDefault();
      const x = Math.min(WALL_W - 1, Math.max(0, cursor.x + m[0]));
      const y = Math.min(WALL_H - 1, Math.max(0, cursor.y + m[1]));
      setCursor({ x, y });
      if (state?.enabled)
        setSaid(`Row ${y + 1}, column ${x + 1}: ${COLOR_NAMES[cellAt(state.cells, x, y)]}.`);
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      void put(cursor.x, cursor.y);
      return;
    }
    const n = Number(e.key);
    if (Number.isInteger(n) && n >= 1 && n <= 5) setColor(n);
  };

  if (failed && !state)
    return (
      <p className="text-sm text-muted">The wall couldn&apos;t load right now. Try again in a minute.</p>
    );
  if (!state) return <div className="aspect-[8/5] max-w-3xl rounded-card border border-border bg-surface" />;
  if (!state.enabled)
    return (
      <p
        data-testid="wall-closed"
        className="max-w-2xl rounded-card border border-border bg-surface p-5 text-sm text-muted"
      >
        {state.reason === "off"
          ? "The wall is closed for now."
          : "The wall needs a shared database that isn't set up on this copy of the site, so it's resting."}
      </p>
    );

  return (
    <div className="flex max-w-3xl flex-col gap-4" data-testid="wall">
      <div role="radiogroup" aria-label="Colour" className="flex flex-wrap items-center gap-2">
        {WALL_COLORS.map((c, i) =>
          i === 0 ? null : (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={color === i}
              aria-label={`${COLOR_NAMES[i]} (key ${i})`}
              onClick={() => setColor(i)}
              className={cn(
                "inline-flex size-9 items-center justify-center rounded-sm border pointer-coarse:size-11",
                color === i ? "border-text" : "border-border",
              )}
            >
              <span aria-hidden="true" className="size-5 rounded-[3px]" style={{ background: c }} />
            </button>
          ),
        )}
        <button
          type="button"
          role="radio"
          aria-checked={color === 0}
          onClick={() => setColor(0)}
          className={cn(
            "inline-flex min-h-9 items-center rounded-sm border px-3 font-mono text-xs pointer-coarse:min-h-11",
            color === 0 ? "border-text text-text" : "border-border text-muted",
          )}
        >
          Clear
        </button>
        <span className="ml-auto font-mono text-xs text-muted" data-testid="wall-cooldown">
          {state.frozen
            ? "The wall is frozen for now"
            : waiting
              ? `Next pixel in ${clock(nextAt - now)}`
              : "Ready"}
        </span>
      </div>
      <div
        tabIndex={0}
        role="application"
        aria-label={`Pixel wall, ${WALL_W} by ${WALL_H}. Arrow keys move, Enter places the chosen colour, keys 1 to 5 pick a colour.`}
        aria-describedby="wall-said"
        onKeyDown={onKey}
        className="rounded-card border border-border p-2 outline-none focus-visible:border-accent"
        style={{ background: BOARD_BG }}
      >
        <svg
          viewBox={`0 0 ${WALL_W * CELL} ${WALL_H * CELL}`}
          className="block h-auto w-full"
          aria-hidden="true"
        >
          {Array.from({ length: WALL_W * WALL_H }, (_, i) => {
            const x = i % WALL_W;
            const y = Math.floor(i / WALL_W);
            const c = cellAt(state.cells, x, y);
            return (
              <rect
                key={i}
                x={x * CELL + 1}
                y={y * CELL + 1}
                width={CELL - 2}
                height={CELL - 2}
                rx={3}
                fill={c ? WALL_COLORS[c] : GRID_LINE}
                className={open ? "cursor-pointer" : undefined}
                data-cursor={open ? "button" : undefined}
                data-cursor-label={open ? "Place" : undefined}
                onClick={() => {
                  setCursor({ x, y });
                  void put(x, y);
                }}
              />
            );
          })}
          <rect
            x={cursor.x * CELL}
            y={cursor.y * CELL}
            width={CELL}
            height={CELL}
            rx={4}
            fill="none"
            stroke="#e3e9ef"
            strokeWidth={1.5}
            className="wall-cursor"
          />
        </svg>
      </div>
      <p id="wall-said" aria-live="polite" className="min-h-5 text-sm text-muted">
        {said}
      </p>
      <p className="text-xs text-muted">
        Placing a pixel sends only its position and colour. A short-lived, salted hash of your network address
        is used to enforce the waiting time and is not stored with the pixel.
      </p>
    </div>
  );
}
