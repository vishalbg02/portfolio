"use client";

import { Dialog } from "radix-ui";
import { useState, useSyncExternalStore } from "react";
import { ACHIEVEMENTS, PLACE_LABELS, type AchievementPlace } from "@/lib/achievement-info";
import { FINAL_REWARD, REWARDS, unlockedSkins, type Reward } from "@/lib/collection";
import { readSkin, setSkin, SKIN_NAMES, subscribeSkin, type CursorSkin } from "@/lib/cursor/skin";
import { useRevealRef } from "@/lib/fx/use-reveal";
import { parsePrefs, prefsSnapshot, savePrefs, subscribePrefs } from "@/lib/prefs";
import { toast } from "@/lib/toast";
import { useAchievements } from "@/lib/use-achievements";
import { cn } from "@/lib/utils/cn";

const PLACES = Object.keys(PLACE_LABELS) as AchievementPlace[];

const small =
  "inline-flex min-h-8 items-center rounded-sm border border-border px-2.5 font-mono text-[11px] text-muted transition-colors hover:border-border-2 hover:text-text pointer-coarse:min-h-11";

function RewardView({
  reward,
  skin,
  onSkin,
}: {
  reward: Reward;
  skin: CursorSkin;
  onSkin: (s: CursorSkin) => void;
}) {
  const prefs = parsePrefs(useSyncExternalStore(subscribePrefs, prefsSnapshot, () => "") || null);
  if (reward.kind === "fact") return <p className="mt-1 text-[13px] text-muted">{reward.body}</p>;
  if (reward.kind === "note")
    return (
      <details className="group mt-1">
        <summary className="cursor-pointer font-mono text-[11px] text-accent">Note: {reward.title}</summary>
        <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{reward.body}</p>
      </details>
    );
  if (reward.kind === "theme") {
    const on = prefs.theme === "ink";
    return (
      <button
        type="button"
        aria-pressed={on}
        onClick={() => savePrefs({ ...prefs, theme: on ? "dark" : "ink" })}
        className={cn(small, "mt-1.5")}
      >
        {on ? "Ink theme on" : "Use the Ink theme"}
      </button>
    );
  }
  const on = skin === reward.skin;
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => onSkin(on ? "classic" : reward.skin)}
      className={cn(small, "mt-1.5", on && "border-accent text-text")}
    >
      {on ? `${reward.name} cursor on` : `Use the ${reward.name} cursor`}
    </button>
  );
}

export default function CollectionDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { found, count, total } = useAchievements();
  const skin = useSyncExternalStore(subscribeSkin, readSkin, () => "classic" as const);
  const revealRef = useRevealRef<HTMLDivElement>();
  const [making, setMaking] = useState(false);
  const complete = count === total;
  const skins = unlockedSkins(found);
  const pickSkin = (s: CursorSkin) => {
    setSkin(s);
    toast.info(s === "classic" ? "Classic cursor back on." : `${SKIN_NAMES[s]} cursor on.`);
  };
  const makeCard = async () => {
    setMaking(true);
    try {
      const { shareVisitCard } = await import("@/lib/visit-card");
      const how = await shareVisitCard(found);
      toast.success(how === "shared" ? "Visit card shared." : "Visit card saved as a PNG.");
    } catch {
      toast.error("Couldn't make the card in this browser.");
    } finally {
      setMaking(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-bg/80" />
        <Dialog.Content
          ref={revealRef}
          aria-describedby="ach-note"
          className="fixed top-[6vh] left-1/2 z-[71] max-h-[88vh] w-[min(520px,calc(100vw-24px))] -translate-x-1/2 overflow-y-auto rounded-card border border-border bg-surface p-5 focus:outline-none"
        >
          <div className="flex items-center justify-between">
            <Dialog.Title className="font-mono text-xs tracking-[0.12em] text-muted uppercase">
              <span className="mr-2 text-accent">◆</span>Collection · {count}/{total} found
            </Dialog.Title>
            <Dialog.Close
              aria-label="Close"
              className="inline-flex size-8 items-center justify-center rounded-sm border border-border text-muted hover:border-border-2 hover:text-text"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none">
                <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            </Dialog.Close>
          </div>
          <p id="ach-note" className="mt-2 text-sm text-muted">
            Things hidden around this site. Each one unlocks something: a cursor, a theme or a note on how
            something was built. What you find is remembered in this browser only.
          </p>
          <div
            role="progressbar"
            aria-label="Collection progress"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={count}
            className="mt-4 h-1.5 overflow-hidden rounded-pill bg-surface-3"
          >
            <div className="h-full rounded-pill bg-accent" style={{ width: `${(count / total) * 100}%` }} />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={makeCard} disabled={making || count === 0} className={small}>
              {making ? "Drawing your card…" : "Make my visit card"}
            </button>
            {skins.length ? (
              <button
                type="button"
                onClick={() => pickSkin("classic")}
                aria-pressed={skin === "classic"}
                className={cn(small, skin === "classic" && "border-accent text-text")}
              >
                Classic cursor
              </button>
            ) : null}
          </div>
          {PLACES.map((place) => (
            <section key={place} className="mt-5">
              <h3 className="font-mono text-[11px] tracking-[0.12em] text-muted uppercase">
                {PLACE_LABELS[place]}
              </h3>
              <ul className="mt-1 divide-y divide-border">
                {ACHIEVEMENTS.filter((a) => a.place === place).map((a) => {
                  const got = found.includes(a.id);
                  return (
                    <li key={a.id} data-found={got} className="flex items-start gap-3 py-3">
                      <span
                        aria-hidden="true"
                        className={`mt-1 size-3 shrink-0 rounded-[2px] ${got ? "bg-accent" : "border border-border-2"}`}
                      />
                      <div className="min-w-0 text-sm">
                        <p className={got ? "text-text" : "text-muted"}>
                          {got ? a.label : "Not found yet"}
                          <span className="sr-only">{got ? ": found" : ""}</span>
                        </p>
                        {got ? (
                          <RewardView reward={REWARDS[a.id]} skin={skin} onSkin={pickSkin} />
                        ) : (
                          <p className="mt-0.5 font-mono text-[11px] text-muted">Hint: {a.hint}</p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          <section
            data-testid="final-reward"
            data-complete={complete}
            className="mt-5 rounded-card border border-border p-4"
          >
            <h3 className="font-mono text-[11px] tracking-[0.12em] text-muted uppercase">
              {complete ? FINAL_REWARD.title : `Find all ${total} for the final reward`}
            </h3>
            {complete ? (
              <>
                <p className="mt-2 text-sm text-text">{FINAL_REWARD.body}</p>
                <button
                  type="button"
                  aria-pressed={skin === FINAL_REWARD.skin}
                  onClick={() => pickSkin(skin === FINAL_REWARD.skin ? "classic" : FINAL_REWARD.skin)}
                  className={cn(small, "mt-2", skin === FINAL_REWARD.skin && "border-accent text-text")}
                >
                  {skin === FINAL_REWARD.skin ? "Orbit cursor on" : "Use the Orbit cursor"}
                </button>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted">{total - count} still hidden.</p>
            )}
          </section>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
