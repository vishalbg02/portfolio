"use client";

import { useCallback, useEffect, useState } from "react";
import { LEVELS } from "@/lib/arcade/packet";
import { PACKET_LEVELS, readProgress, recordLevel } from "@/lib/arcade/progress";
import { play } from "@/lib/sound";
import { cn } from "@/lib/utils/cn";
import { primary, quiet } from "../styles";
import type { GameProps } from "../types";
import { PacketBoard, type Solved } from "./PacketBoard";

const firstOpen = () => {
  const cleared = readProgress().packet.filter((s) => s > 0).length;
  return Math.min(PACKET_LEVELS, cleared + 1);
};

export default function PacketRouter({ paused, calm, onHud, onOver }: GameProps) {
  const [n, setN] = useState(firstOpen);
  const [stars, setStars] = useState<number[]>(() => readProgress().packet);
  const level = LEVELS[n - 1]!;
  const unlocked = Math.min(PACKET_LEVELS, stars.filter((s) => s > 0).length + 1);

  useEffect(() => {
    onHud([
      { label: "Level", value: `${n}/${PACKET_LEVELS}` },
      { label: "Budget", value: `${level.budget} cables` },
      { label: "Stars", value: String(stars.reduce((a, b) => a + b, 0)) },
    ]);
  }, [n, level.budget, stars, onHud]);

  const onSolved = useCallback(
    (s: Solved) => {
      setStars(recordLevel(level.n, s.stars).packet);
      if (level.n === PACKET_LEVELS) play("chime");
    },
    [level.n],
  );

  const finishAll = () => {
    const p = readProgress().packet;
    const total = p.reduce((a, b) => a + b, 0);
    onOver({
      score: total,
      recorded: true,
      lines: [`All ${PACKET_LEVELS} levels routed`, `${total} of ${PACKET_LEVELS * 3} stars`],
    });
  };

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col gap-3 overflow-y-auto px-4 py-4 sm:px-6">
      <nav aria-label="Levels" className="flex flex-wrap gap-1.5">
        {LEVELS.map((l) => {
          const got = stars[l.n - 1] ?? 0;
          const open = l.n <= unlocked;
          return (
            <button
              key={l.n}
              type="button"
              disabled={!open}
              aria-current={l.n === n ? "step" : undefined}
              aria-label={`Level ${l.n}${got ? `, ${got} of 3 stars` : open ? "" : ", locked"}`}
              onClick={() => setN(l.n)}
              className={cn(
                "inline-flex min-h-8 min-w-8 items-center justify-center rounded-sm border px-2 font-mono text-xs pointer-coarse:min-h-11 pointer-coarse:min-w-11",
                l.n === n ? "border-accent text-accent" : "border-border text-text",
                !open && "opacity-40",
              )}
            >
              {l.n}
              {got ? <span className="ml-1 text-accent">{"★".repeat(got)}</span> : null}
            </button>
          );
        })}
      </nav>
      <div>
        <h3 className="text-sm font-semibold text-text">
          Level {level.n}: {level.title}
        </h3>
        <p className="mt-1 text-sm text-muted" data-packet-tip="">
          {level.tip}
        </p>
      </div>
      <PacketBoard
        key={level.n}
        level={level}
        paused={paused}
        calm={calm}
        onSolved={onSolved}
        done={(s, retry) =>
          level.n < PACKET_LEVELS ? (
            <>
              <button type="button" className={primary} onClick={() => setN(level.n + 1)}>
                Next level
              </button>
              {s.stars < 3 ? (
                <button type="button" className={quiet} onClick={retry}>
                  Replay for more stars
                </button>
              ) : null}
            </>
          ) : (
            <button type="button" className={primary} onClick={finishAll}>
              See the result
            </button>
          )
        }
      />
    </div>
  );
}
