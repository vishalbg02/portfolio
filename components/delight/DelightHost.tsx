"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { CURSOR_HOLD } from "@/lib/cursor/signal";
import {
  LOGO_HOLD,
  OPEN_GAME_EVENT,
  OPEN_TERMINAL_EVENT,
  konamiProgress,
  nextInkTheme,
  rememberInk,
} from "@/lib/delight";
import { readPrefs, savePrefs } from "@/lib/prefs";
import { toast } from "@/lib/toast";
import { isTypingTarget } from "@/lib/shortcuts";
import { unlock } from "@/lib/achievements";

const TerminalDialog = dynamic(() => import("@/components/terminal/TerminalDialog"), { ssr: false });
const CosmoStrikeDialog = dynamic(() => import("@/components/games/CosmoStrikeDialog"), { ssr: false });

type Overlay = "terminal" | "game" | null;

/**
 * Always-mounted and tiny: it only listens. The terminal and the game are separate chunks that are
 * fetched the first time they open (via `~`, the palette, the Konami code or the terminal itself).
 */
export function DelightHost() {
  const [open, setOpen] = useState<Overlay>(null);
  const [loaded, setLoaded] = useState({ terminal: false, game: false });
  const openRef = useRef<Overlay>(null);

  const show = useCallback((which: Exclude<Overlay, null>) => {
    openRef.current = which;
    unlock(which === "terminal" ? "terminal" : "cosmostrike");
    setLoaded((l) => ({ ...l, [which]: true }));
    setOpen(which);
  }, []);
  const close = useCallback(() => {
    openRef.current = null;
    setOpen(null);
  }, []);

  useEffect(() => {
    let progress = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || isTypingTarget(e.target)) return;
      if (openRef.current) return;
      if (e.key === "~" || e.key === "`") {
        e.preventDefault();
        show("terminal");
        return;
      }
      progress = konamiProgress(progress, e.key);
      if (progress === 10) {
        progress = 0;
        track("easter_egg_found", { name: "konami" });
        show("game");
      }
    };
    const onHold = (e: Event) => {
      if ((e as CustomEvent<{ name?: string }>).detail?.name !== LOGO_HOLD) return;
      const prefs = readPrefs();
      const theme = nextInkTheme(prefs.theme);
      if (theme === "ink") {
        rememberInk();
        unlock("ink");
        track("easter_egg_found", { name: "logo-hold" });
      }
      savePrefs({ ...prefs, theme });
      toast.info(
        theme === "ink"
          ? "Ink theme unlocked: the site in black and white. Hold the logo again, or use Settings, to switch back."
          : "Back to Night.",
      );
      const swallow = (c: MouseEvent) => {
        if ((c.target as Element | null)?.closest(`[data-cursor-hold="${LOGO_HOLD}"]`)) {
          c.preventDefault();
          c.stopPropagation();
        }
      };
      window.addEventListener("click", swallow, { capture: true, once: true });
    };
    const onTerminal = () => show("terminal");
    const onGame = () => show("game");
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_TERMINAL_EVENT, onTerminal);
    window.addEventListener(OPEN_GAME_EVENT, onGame);
    window.addEventListener(CURSOR_HOLD, onHold);
    return () => {
      window.removeEventListener(CURSOR_HOLD, onHold);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_TERMINAL_EVENT, onTerminal);
      window.removeEventListener(OPEN_GAME_EVENT, onGame);
    };
  }, [show]);

  return (
    <>
      {loaded.terminal ? (
        <TerminalDialog open={open === "terminal"} onOpenChange={(o) => (o ? show("terminal") : close())} />
      ) : null}
      {loaded.game ? (
        <CosmoStrikeDialog open={open === "game"} onOpenChange={(o) => (o ? show("game") : close())} />
      ) : null}
    </>
  );
}
