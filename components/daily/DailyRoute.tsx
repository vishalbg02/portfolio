"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { PacketBoard, type Solved } from "@/components/arcade/games/PacketBoard";
import { primary, quiet } from "@/components/arcade/styles";
import { unlock } from "@/lib/achievements";
import { track } from "@/lib/analytics";
import {
  dailyLevel,
  dailySnapshot,
  dailyUrl,
  dayKey,
  dayNumber,
  formatCountdown,
  liveStreak,
  msToNext,
  parseDaily,
  recordDaily,
  shareText,
  subscribeDaily,
  type DailyResult,
} from "@/lib/arcade/daily";
import { copyText } from "@/lib/clipboard";
import { motionAllowed } from "@/lib/prefs";
import { toast } from "@/lib/toast";
import { nowMs } from "@/lib/utils/now";

function useCountdown() {
  const [left, setLeft] = useState(() => msToNext(Date.now()));
  useEffect(() => {
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") setLeft(msToNext(Date.now()));
    }, 1000);
    return () => window.clearInterval(t);
  }, []);
  return left;
}

export default function DailyRoute() {
  const [key, setKey] = useState(() => dayKey(Date.now()));
  const level = useMemo(() => dailyLevel(key), [key]);
  const state = parseDaily(useSyncExternalStore(subscribeDaily, dailySnapshot, () => "") || null);
  const today = state.days[key] ?? null;
  const streak = liveStreak(state, key);
  const left = useCountdown();
  const [calm] = useState(() => !motionAllowed());
  const stale = dayKey(nowMs()) !== key;

  const onSolved = useCallback(
    (s: Solved) => {
      recordDaily(key, s);
      unlock("daily");
      track("game_over", { game: "daily", score: s.stars });
    },
    [key],
  );

  const share = async (r: DailyResult) => {
    const text = shareText(key, level, r);
    track("score_share", { game: "daily" });
    if (typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ text });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    if (await copyText(text)) toast.success("Result copied. Paste it anywhere.");
    else toast.error("Couldn't copy in this browser.");
  };

  return (
    <div className="flex flex-col gap-4" data-testid="daily" data-day={key}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 className="text-xl font-semibold">
          Route #{dayNumber(key)}{" "}
          <span className="font-mono text-sm font-normal text-muted">
            {new Intl.DateTimeFormat("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
              timeZone: "UTC",
            }).format(new Date(`${key}T00:00:00Z`))}
          </span>
        </h2>
        <p className="font-mono text-xs text-muted" aria-live="off">
          Streak{" "}
          <span className="text-text" data-testid="daily-streak">
            {streak}
          </span>
          <span aria-hidden="true"> · </span>best {state.best}
          <span aria-hidden="true"> · </span>next route in{" "}
          <span className="text-text" data-testid="daily-countdown">
            {formatCountdown(left)}
          </span>
        </p>
      </div>
      <p className="text-sm text-muted">{level.tip}</p>
      {today ? (
        <div className="flex flex-wrap items-center gap-3 rounded-card border border-border bg-surface px-4 py-3 text-sm">
          <span>
            Solved today: <span className="text-accent">{"★".repeat(today.stars)}</span>
            <span className="text-muted">{"☆".repeat(3 - today.stars)}</span> with {today.cables} cables.
          </span>
          <button type="button" className={quiet} onClick={() => share(today)}>
            Share result
          </button>
        </div>
      ) : null}
      {stale ? (
        <p className="text-sm">
          A new route is ready.{" "}
          <button type="button" className={quiet} onClick={() => setKey(dayKey(Date.now()))}>
            Load it
          </button>
        </p>
      ) : null}
      <div className="flex flex-col gap-3">
        <PacketBoard
          key={key}
          level={level}
          paused={false}
          calm={calm}
          big
          onSolved={onSolved}
          done={(s, retry) => (
            <>
              <button type="button" className={primary} onClick={() => share(s)}>
                Share result
              </button>
              {s.stars < 3 ? (
                <button type="button" className={quiet} onClick={retry}>
                  Try for fewer cables
                </button>
              ) : null}
            </>
          )}
        />
      </div>
      <p className="font-mono text-[11px] text-muted">
        Share text links to {new URL(dailyUrl()).host}/daily and shows only your route, not who you are.
      </p>
    </div>
  );
}
