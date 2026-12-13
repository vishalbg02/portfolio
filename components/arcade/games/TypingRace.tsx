"use client";

import { useEffect, useRef, useState } from "react";
import { GAMES } from "@/lib/arcade/games";
import { startLoop } from "@/lib/arcade/loop";
import {
  ROUND_MS,
  accuracy,
  netWpm,
  newTyping,
  remainingSec,
  tick,
  tierAt,
  typeChar,
  wpm,
  type TypingState,
} from "@/lib/arcade/typing";
import { play } from "@/lib/sound";
import { cn } from "@/lib/utils/cn";
import { cursorProps } from "../cursor";
import type { GameProps } from "../types";

const TIERS = ["commands", "git", "code"];

export default function TypingRace({ paused, onHud, onOver }: GameProps) {
  const [s, setS] = useState<TypingState>(() => newTyping());
  const [missed, setMissed] = useState(0);
  const [started, setStarted] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const state = useRef(s);
  const over = useRef(false);

  useEffect(() => {
    state.current = s;
    const w = wpm(s.correctChars, Math.max(1000, s.elapsed));
    onHud([
      { label: "Time", value: `${remainingSec(s)}s` },
      { label: "WPM", value: String(w) },
      { label: "Accuracy", value: `${accuracy(s.correctChars, s.keystrokes)}%` },
      { label: "Streak", value: String(s.streak) },
    ]);
    if (s.done && !over.current) {
      over.current = true;
      onOver({
        score: netWpm(s),
        lines: [
          `${w} WPM raw, ${accuracy(s.correctChars, s.keystrokes)}% accuracy, so ${netWpm(s)} WPM net`,
          `${s.shipped} ${s.shipped === 1 ? "line" : "lines"} shipped, best streak ${s.bestStreak}`,
        ],
      });
    }
  }, [s, onHud, onOver]);

  useEffect(() => {
    if (paused) return;
    input.current?.focus();
    if (!started) return;
    let last = 0;
    return startLoop(() => ({
      step: (dt) => {
        last += dt;
      },
      render: () => {
        if (last < 100) return;
        const dt = last;
        last = 0;
        setS((cur) => tick(cur, dt));
      },
    }));
  }, [paused, started]);

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    const cur = state.current;
    if (paused || cur.done || value.length <= cur.typed.length) return;
    let next = cur;
    for (const ch of value.slice(cur.typed.length)) {
      const before = next.errors;
      next = typeChar(next, ch);
      if (next.errors > before) {
        setMissed((m) => m + 1);
        break;
      }
    }
    if (!started) setStarted(true);
    if (next.shipped > cur.shipped) play("tap");
    setS(next);
  };

  const done = s.target.slice(0, s.typed.length);
  const at = s.target[s.typed.length] ?? "";
  const rest = s.target.slice(s.typed.length + 1);
  const tier = tierAt(s.elapsed);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-6 px-5 py-8">
      <div className="flex items-center justify-between font-mono text-xs text-muted">
        <span>
          {TIERS.map((t, i) => (
            <span key={t} className={cn(i === tier ? "text-accent" : undefined)}>
              {i > 0 ? " → " : ""}
              {t}
            </span>
          ))}
        </span>
        <span>{s.shipped} shipped</span>
      </div>
      <div
        className="h-1 overflow-hidden rounded-pill bg-surface-2"
        role="progressbar"
        aria-label="Time left"
        aria-valuemin={0}
        aria-valuemax={ROUND_MS / 1000}
        aria-valuenow={remainingSec(s)}
      >
        <div className="h-full bg-accent" style={{ width: `${100 - (s.elapsed / ROUND_MS) * 100}%` }} />
      </div>
      <p
        data-typing-target=""
        className="rounded-card border border-border bg-surface px-4 py-5 font-mono text-lg leading-relaxed break-all text-muted sm:text-2xl"
        {...cursorProps(GAMES.typing.pointer)}
      >
        <span aria-hidden="true">
          <span className="text-muted">$ </span>
          <span className="text-accent">{done}</span>
          <span
            key={missed}
            className={cn(
              "border-b-2 text-text",
              missed > 0 && s.dirty ? "typing-miss border-danger" : "border-accent",
            )}
          >
            {at === " " ? " " : at}
          </span>
          <span className="text-text">{rest}</span>
        </span>
        <span className="sr-only">Type: {s.target}</span>
      </p>
      <label className="block">
        <span className="sr-only">Type the line shown above</span>
        <input
          ref={input}
          value={s.typed}
          onChange={onChange}
          onPaste={(e) => e.preventDefault()}
          onDrop={(e) => e.preventDefault()}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="next"
          disabled={s.done}
          data-typing-input=""
          className="w-full rounded-sm border border-border bg-bg px-3 py-2.5 font-mono text-base text-text focus:border-accent focus:outline-none"
          placeholder={started ? "" : "Start typing to start the clock"}
        />
      </label>
      <p className="text-center font-mono text-xs text-muted" aria-live="polite">
        {s.streak >= 3 ? `Streak ${s.streak}: ${s.streak} clean lines in a row` : " "}
      </p>
    </div>
  );
}
