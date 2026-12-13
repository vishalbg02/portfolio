"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { ACHIEVEMENTS, ACH_EVENT, type AchievementId } from "@/lib/achievements";
import { track } from "@/lib/analytics";
import { BREAK_KEY, shouldOfferBreak } from "@/lib/arcade/break";
import { OPEN_ARCADE_EVENT, type OpenArcadeDetail } from "@/lib/arcade/events";
import { isGameId, type GameId } from "@/lib/arcade/games";
import { REWARDS } from "@/lib/arcade/rewards";
import { isTypingTarget } from "@/lib/shortcuts";
import { toast } from "@/lib/toast";

const ArcadeOverlay = dynamic(() => import("./ArcadeOverlay"), { ssr: false });
const BreakPrompt = dynamic(() => import("./BreakPrompt"), { ssr: false });

const SECRET = "arcade";
const TICK_MS = 5_000;

const sectionInView = () => {
  const middle = window.innerHeight / 2;
  const top = [...document.querySelectorAll<HTMLElement>("main section[id]")].filter(
    (s) => !s.parentElement?.closest("section[id]"),
  );
  const hit = top.find((s) => {
    const r = s.getBoundingClientRect();
    return r.top <= middle && r.bottom >= middle;
  });
  return hit?.id ?? null;
};

const session = () => {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
};

export function ArcadeHost() {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [game, setGame] = useState<GameId | null>(null);
  const [request, setRequest] = useState(0);
  const [offer, setOffer] = useState(false);
  const opened = useRef(false);

  const show = useCallback((g: GameId | null) => {
    opened.current = true;
    setOffer(false);
    setGame(g);
    setRequest((r) => r + 1);
    setMounted(true);
    setOpen(true);
  }, []);

  useEffect(() => {
    const onOpen = (e: Event) => {
      const g = (e as CustomEvent<OpenArcadeDetail | undefined>).detail?.game;
      show(isGameId(g) ? g : null);
    };
    let typed = "";
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || isTypingTarget(e.target)) return;
      if (document.querySelector("[role=dialog]")) return;
      typed = (typed + e.key.toLowerCase()).slice(-SECRET.length);
      if (typed !== SECRET) return;
      typed = "";
      track("easter_egg_found", { name: "arcade-word" });
      show(null);
    };
    const onFound = (e: Event) => {
      const id = (e as CustomEvent<{ id: AchievementId; count: number }>).detail?.id;
      const a = ACHIEVEMENTS.find((x) => x.id === id);
      if (!a || !REWARDS[a.id]) return;
      const count = (e as CustomEvent<{ count: number }>).detail.count;
      toast.success(`Discovered: ${a.label} (${count}/${ACHIEVEMENTS.length}). ${REWARDS[a.id]}`);
    };
    window.addEventListener(OPEN_ARCADE_EVENT, onOpen);
    window.addEventListener("keydown", onKey);
    window.addEventListener(ACH_EVENT, onFound);
    return () => {
      window.removeEventListener(OPEN_ARCADE_EVENT, onOpen);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(ACH_EVENT, onFound);
    };
  }, [show]);

  useEffect(() => {
    if (session()?.getItem(BREAK_KEY)) return;
    let visibleMs = 0;
    const t = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      visibleMs += TICK_MS;
      const contact = document.querySelector<HTMLTextAreaElement>("#contact textarea");
      const ready = shouldOfferBreak({
        path: location.pathname,
        visibleMs,
        scene: sectionInView(),
        overlayOpen:
          Boolean(document.querySelector("[role=dialog], [data-grid-sheet]")) ||
          document.documentElement.hasAttribute("data-tour-active"),
        typing: isTypingTarget(document.activeElement) || Boolean(contact?.value.trim()),
        handled: Boolean(session()?.getItem(BREAK_KEY)),
        playedThisVisit: opened.current,
      });
      if (!ready) return;
      session()?.setItem(BREAK_KEY, "shown");
      setOffer(true);
      window.clearInterval(t);
    }, TICK_MS);
    return () => window.clearInterval(t);
  }, []);

  return (
    <>
      {mounted ? <ArcadeOverlay open={open} game={game} request={request} onOpenChange={setOpen} /> : null}
      {offer ? <BreakPrompt onPlay={() => show(null)} onDismiss={() => setOffer(false)} /> : null}
    </>
  );
}
