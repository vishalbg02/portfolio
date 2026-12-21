"use client";

import { useSyncExternalStore } from "react";
import { GAMES, GAME_IDS, formatScore, type GameId } from "@/lib/arcade/games";
import {
  PACKET_LEVELS,
  packetCleared,
  packetStars,
  parseProgress,
  progressSnapshot,
  subscribeProgress,
} from "@/lib/arcade/progress";
import { GamePreview } from "./GamePreview";

export function useProgress() {
  return parseProgress(useSyncExternalStore(subscribeProgress, progressSnapshot, () => "") || null);
}

export function ArcadeHub({ onPick }: { onPick: (id: GameId) => void }) {
  const progress = useProgress();
  return (
    <ul className="grid gap-3 min-[560px]:grid-cols-2 lg:grid-cols-3" data-arcade-hub="">
      {GAME_IDS.map((id) => {
        const g = GAMES[id];
        const rec = progress.games[id];
        const unplayed = rec.plays === 0;
        const record =
          id === "packet"
            ? `${packetCleared(progress)}/${PACKET_LEVELS} levels · ${packetStars(progress)} ★`
            : rec.best > 0
              ? `Best ${formatScore(id, rec.best)}`
              : `Par ${g.parLabel}`;
        return (
          <li key={id} className="h-full">
            <button
              type="button"
              onClick={() => onPick(id)}
              data-game-card={id}
              className="group flex h-full w-full flex-col gap-3 rounded-card border border-border bg-surface p-3.5 text-left transition-colors hover:border-border-2 focus-visible:border-accent"
            >
              <GamePreview id={id} />
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold text-text">{g.title}</span>
                  <span className="mt-0.5 block font-mono text-xs text-muted">{g.tagline}</span>
                </span>
                {unplayed ? (
                  <span className="shrink-0 rounded-pill border border-accent px-2 py-0.5 font-mono text-[11px] text-accent">
                    Unplayed
                  </span>
                ) : null}
              </span>
              <span className="mt-auto flex items-center justify-between gap-2 font-mono text-xs">
                <span className="text-text">{record}</span>
                <span aria-hidden="true" className="text-muted transition-colors group-hover:text-accent">
                  Play →
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
