"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { gridLine } from "@/lib/arcade/commentary";
import { GAMES, formatScore, type GameId } from "@/lib/arcade/games";
import { shareScore, shareUrl } from "@/lib/arcade/share";
import { copyText } from "@/lib/clipboard";
import { toast } from "@/lib/toast";
import { primary, quiet } from "./styles";
import type { Finished } from "./GameShell";

const Board = dynamic(() => import("./Board"), { ssr: false });

export function GameOver({
  id,
  result,
  onAgain,
  onBack,
}: {
  id: GameId;
  result: Finished;
  onAgain: () => void;
  onBack: () => void;
}) {
  const g = GAMES[id];
  const again = useRef<HTMLButtonElement>(null);
  const [board, setBoard] = useState(false);
  const [sharing, setSharing] = useState(false);
  const { score, outcome } = result;
  const line = gridLine(id, { score, best: outcome.best, isBest: outcome.isBest, plays: result.plays });

  useEffect(() => {
    again.current?.focus();
  }, []);

  const share = async () => {
    setSharing(true);
    const done = await shareScore(id, score, outcome.best);
    setSharing(false);
    if (done === "shared") track("score_share", { game: id, how: "share" });
    if (done === "saved") {
      track("score_share", { game: id, how: "image" });
      const copied = await copyText(shareUrl(id));
      toast.success(copied ? "Score card saved, and the link is copied" : "Score card saved");
    }
    if (done === "failed") toast.error("Couldn't make the score card in this browser");
  };

  return (
    <div className="absolute inset-0 overflow-y-auto bg-bg">
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-5 py-8" data-game-over="">
        <div role="status">
          <p className="font-mono text-[11px] tracking-[0.12em] text-muted uppercase">
            {id === "packet" ? "Network routed" : "Game over"}
          </p>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span data-final-score="" className="font-mono text-5xl font-semibold text-accent font-tabular">
              {score.toLocaleString("en-US")}
            </span>
            <span className="font-mono text-sm text-text">{g.unit}</span>
            {outcome.isBest ? (
              <span className="rounded-pill border border-accent px-2 py-0.5 font-mono text-[11px] text-accent">
                New best
              </span>
            ) : null}
          </p>
          <p className="mt-1 font-mono text-xs text-muted">
            Best {formatScore(id, outcome.best)} · par {g.parLabel}
          </p>
        </div>
        {result.lines.length > 0 ? (
          <ul className="space-y-1 text-sm text-text">
            {result.lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        ) : null}
        <p
          className="flex gap-2 rounded-card border border-border bg-surface px-3.5 py-3 text-sm text-text"
          data-grid-comment=""
        >
          <span className="shrink-0 font-mono text-xs text-accent">GRID ›</span>
          <span>{line}</span>
        </p>
        <div className="flex flex-wrap gap-2">
          <button ref={again} type="button" className={primary} onClick={onAgain}>
            Play again
          </button>
          <button type="button" className={quiet} onClick={share} disabled={sharing} aria-busy={sharing}>
            Share my score
          </button>
          {g.board ? (
            <button type="button" className={quiet} aria-expanded={board} onClick={() => setBoard((b) => !b)}>
              Global board
            </button>
          ) : null}
          <button type="button" className={quiet} onClick={onBack}>
            All games
          </button>
        </div>
        {board ? <Board id={id} score={score} ms={result.ms} /> : null}
      </div>
    </div>
  );
}
