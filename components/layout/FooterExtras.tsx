"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ACH_EVENT, OPEN_COLLECTION_EVENT } from "@/lib/achievements";
import { parsePrefs, prefsSnapshot, savePrefs, subscribePrefs } from "@/lib/prefs";
import { replayIntro } from "@/lib/intro/replay";
import { setSound } from "@/lib/sound";
import { toast } from "@/lib/toast";
import { PresenceWall } from "./PresenceWall";
import { useAchievements } from "@/lib/use-achievements";
import { useSoundOn } from "@/lib/use-sound";
import { cn } from "@/lib/utils/cn";

const CollectionDialog = dynamic(() => import("./CollectionDialog"), { ssr: false });

const btn =
  "inline-flex min-h-8 items-center gap-2 rounded-sm border border-border px-2.5 font-mono text-xs text-muted transition-colors hover:border-border-2 hover:text-text pointer-coarse:min-h-11";

/**
 * The footer's playful corner: who is here right now (the visitor wall), how many hidden things you have found, the
 * sound switch, and a small link that replays the opening sequence (in place on the home page). Small and client-only; the dialog and the wall are separate lazy chunks.
 */
export function FooterExtras() {
  const { count, total } = useAchievements();
  const sound = useSoundOn();
  const prefs = parsePrefs(useSyncExternalStore(subscribePrefs, prefsSnapshot, () => "") || null);
  const day = prefs.theme === "day";
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [found, setFound] = useState(0);

  useEffect(() => {
    const onFound = () => setFound((n) => n + 1);
    const onOpen = () => {
      setMounted(true);
      setOpen(true);
    };
    window.addEventListener(ACH_EVENT, onFound);
    window.addEventListener(OPEN_COLLECTION_EVENT, onOpen);
    return () => {
      window.removeEventListener(ACH_EVENT, onFound);
      window.removeEventListener(OPEN_COLLECTION_EVENT, onOpen);
    };
  }, []);

  return (
    <div className="flex flex-col gap-4">
      {/* the replay link shares the wall's label line, so the footer keeps its height */}
      <div className="relative">
        <PresenceWall />
        <button
          type="button"
          onClick={() => {
            if (!replayIntro()) toast.info("The intro stays off while your device asks for reduced motion.");
          }}
          className="absolute -top-2 right-0 inline-flex min-h-8 items-center gap-1.5 rounded-sm px-1 font-mono text-xs text-muted transition-colors hover:text-text pointer-coarse:-top-3.5 pointer-coarse:min-h-11"
        >
          <span aria-hidden="true" className="text-accent">
            ▶
          </span>
          Replay intro
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => {
            setMounted(true);
            setOpen(true);
          }}
          className={btn}
        >
          <span key={found} aria-hidden="true" className={cn("text-accent", found > 0 && "ach-pop")}>
            ◆
          </span>
          <span data-testid="ach-count">
            {count}/{total} found
          </span>
        </button>
        <button type="button" aria-pressed={sound} onClick={() => setSound(!sound)} className={btn}>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
            <path d="M2 5h2.5L8 2.5v9L4.5 9H2z" fill="currentColor" />
            {sound ? (
              <path d="M10 4.5c1 1.4 1 3.6 0 5" stroke="currentColor" strokeWidth="1.3" />
            ) : (
              <path d="M10 5l3 4M13 5l-3 4" stroke="currentColor" strokeWidth="1.3" />
            )}
          </svg>
          <span className={cn(sound && "text-text")}>Sound {sound ? "on" : "off"}</span>
        </button>
        <button
          type="button"
          aria-pressed={day}
          onClick={() => savePrefs({ ...prefs, theme: day ? "dark" : "day" })}
          className={btn}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
            <circle cx="7" cy="7" r="5" stroke="currentColor" strokeWidth="1.3" />
            <path d="M7 2a5 5 0 0 1 0 10z" fill="currentColor" />
          </svg>
          <span className={cn(day && "text-text")}>Day mode {day ? "on" : "off"}</span>
        </button>
      </div>
      {mounted ? <CollectionDialog open={open} onOpenChange={setOpen} /> : null}
    </div>
  );
}
