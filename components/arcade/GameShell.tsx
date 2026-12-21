"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type ComponentType, type RefObject } from "react";
import { track } from "@/lib/analytics";
import { GAMES, formatScore, type GameId } from "@/lib/arcade/games";
import { markPlayed, readProgress, recordResult, type Outcome } from "@/lib/arcade/progress";
import { motionAllowed } from "@/lib/prefs";
import { play, setSound } from "@/lib/sound";
import { useSoundOn } from "@/lib/use-sound";
import { cn } from "@/lib/utils/cn";
import { GameOver } from "./GameOver";
import { kbd, primary, quiet } from "./styles";
import type { GameProps, GameResult, HudItem } from "./types";

const loading = () => (
  <p className="grid h-full place-items-center font-mono text-xs text-muted" role="status">
    Loading…
  </p>
);

const COMPONENTS: Record<GameId, ComponentType<GameProps>> = {
  typing: dynamic(() => import("./games/TypingRace"), { ssr: false, loading }),
  squash: dynamic(() => import("./games/BugSquash"), { ssr: false, loading }),
  runner: dynamic(() => import("./games/DeployRunner"), { ssr: false, loading }),
  snake: dynamic(() => import("./games/BranchSnake"), { ssr: false, loading }),
  packet: dynamic(() => import("./games/PacketRouter"), { ssr: false, loading }),
};

type Status = "intro" | "playing" | "paused" | "over";
export type Finished = GameResult & { outcome: Outcome; plays: number; ms: number };

export function GameShell({
  id,
  onBack,
  escapeRef,
}: {
  id: GameId;
  onBack: () => void;
  escapeRef: RefObject<(() => boolean) | null>;
}) {
  const g = GAMES[id];
  const Game = COMPONENTS[id];
  const [status, setStatus] = useState<Status>("intro");
  const [run, setRun] = useState(0);
  const [hud, setHud] = useState<HudItem[]>([]);
  const [finished, setFinished] = useState<Finished | null>(null);
  const [calm, setCalm] = useState(false);
  const [best] = useState(() => readProgress().games[id].best);
  const sound = useSoundOn();
  const statusRef = useRef<Status>("intro");
  const startedAt = useRef(0);
  const resumeRef = useRef<HTMLButtonElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);

  const go = useCallback((next: Status) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const start = useCallback(() => {
    setCalm(!motionAllowed());
    setHud([]);
    setFinished(null);
    setRun((r) => r + 1);
    startedAt.current = performance.now();
    markPlayed(id);
    track("game_start", { game: id });
    go("playing");
  }, [go, id]);

  const pause = useCallback(() => {
    if (statusRef.current === "playing") go("paused");
  }, [go]);
  const resume = useCallback(() => {
    if (statusRef.current === "paused") go("playing");
  }, [go]);

  const onOver = useCallback(
    (result: GameResult) => {
      if (statusRef.current !== "playing") return;
      const ms = Math.round(performance.now() - startedAt.current);
      const outcome = result.recorded
        ? { best: Math.max(readProgress().games[id].best, result.score), isBest: false, reachedPar: false }
        : recordResult(id, result.score);
      if (outcome.isBest) play("chime");
      track("game_over", { game: id, score: result.score });
      setFinished({ ...result, outcome, plays: readProgress().games[id].plays, ms });
      go("over");
    },
    [go, id],
  );

  useEffect(() => {
    escapeRef.current = () => {
      if (statusRef.current === "playing") {
        pause();
        return true;
      }
      if (statusRef.current === "paused") {
        resume();
        return true;
      }
      onBack();
      return true;
    };
    return () => {
      escapeRef.current = null;
    };
  }, [escapeRef, onBack, pause, resume]);

  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === "hidden") pause();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "p" && e.key !== "P") return;
      if (e.target instanceof HTMLInputElement && statusRef.current === "playing") return;
      if (statusRef.current === "playing") pause();
      else if (statusRef.current === "paused") resume();
      else return;
      e.preventDefault();
    };
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("blur", pause);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("blur", pause);
      window.removeEventListener("keydown", onKey);
    };
  }, [pause, resume]);

  useEffect(() => {
    if (status === "paused") resumeRef.current?.focus();
    if (status === "intro") startRef.current?.focus();
  }, [status]);

  const live = status === "playing" || status === "paused";

  return (
    <section
      aria-labelledby="arcade-game-title"
      data-game={id}
      data-status={status}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border px-4 py-2.5 sm:px-6">
        <div className="min-w-0">
          <h2 id="arcade-game-title" className="text-base font-semibold text-text">
            {g.title}
            <span className="ml-2 font-mono text-xs font-normal text-muted max-sm:hidden">{g.tagline}</span>
          </h2>
        </div>
        {live && hud.length > 0 ? (
          <dl data-hud="" className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs">
            {hud.map((h) => (
              <div key={h.label} className="flex gap-1.5">
                <dt className="text-muted">{h.label}</dt>
                <dd className="text-text font-tabular">{h.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        <div className="flex flex-wrap gap-2">
          {live ? (
            <button
              type="button"
              className={quiet}
              onClick={status === "playing" ? pause : resume}
              aria-keyshortcuts="P"
            >
              {status === "playing" ? "Pause" : "Resume"}
            </button>
          ) : null}
          {live ? (
            <button type="button" className={`${quiet} max-sm:hidden`} onClick={start}>
              Restart
            </button>
          ) : null}
          <button type="button" className={quiet} aria-pressed={sound} onClick={() => setSound(!sound)}>
            Sound {sound ? "on" : "off"}
          </button>
          <button type="button" className={live ? `${quiet} max-sm:hidden` : quiet} onClick={onBack}>
            All games
          </button>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col">
        {live ? (
          <div className="flex min-h-0 flex-1 flex-col" inert={status === "paused"}>
            <Game key={run} paused={status !== "playing"} calm={calm} onHud={setHud} onOver={onOver} />
          </div>
        ) : null}

        {status === "intro" ? (
          <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-5 px-5 py-8">
            <p className="text-[15px] leading-relaxed text-text">{g.about}</p>
            <div>
              <h3 className="font-mono text-[11px] tracking-[0.12em] text-muted uppercase">How to play</h3>
              <ul className="mt-2 space-y-1.5 text-sm text-text">
                {g.howTo.map((line) => (
                  <li key={line} className="flex gap-2">
                    <span aria-hidden="true" className="text-accent">
                      ›
                    </span>
                    {line}
                  </li>
                ))}
              </ul>
            </div>
            <p className="font-mono text-xs text-muted">
              <span className="pointer-coarse:hidden">Keys: {g.keys}. </span>
              <span className="hidden pointer-coarse:inline">Touch: {g.touch}. </span>
              <span className={kbd}>P</span> or <span className={kbd}>Esc</span> pauses.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button ref={startRef} type="button" className={primary} onClick={start}>
                Start
              </button>
              <span className="font-mono text-xs text-muted">
                {best > 0 ? `Your best: ${formatScore(id, best)}` : `Par: ${g.parLabel}`}
              </span>
            </div>
          </div>
        ) : null}

        {status === "paused" ? (
          <div
            role="dialog"
            aria-modal="false"
            aria-labelledby="arcade-paused"
            className="absolute inset-0 grid place-items-center bg-bg/85"
          >
            <div className="flex flex-col items-center gap-3 text-center">
              <p id="arcade-paused" className="font-mono text-sm text-text">
                Paused
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <button ref={resumeRef} type="button" className={primary} onClick={resume}>
                  Resume
                </button>
                <button type="button" className={quiet} onClick={start}>
                  Restart
                </button>
                <button type="button" className={quiet} onClick={onBack}>
                  Quit to the arcade
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {status === "over" && finished ? (
          <GameOver id={id} result={finished} onAgain={start} onBack={onBack} />
        ) : null}
      </div>

      {live ? (
        <p className={cn("border-t border-border px-4 py-2 font-mono text-[11px] text-muted sm:px-6")}>
          <span className="pointer-coarse:hidden">{g.keys}</span>
          <span className="hidden pointer-coarse:inline">{g.touch}</span>
          <span aria-hidden="true"> · </span>P pauses
        </p>
      ) : null}
    </section>
  );
}
