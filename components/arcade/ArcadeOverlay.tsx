"use client";

import { Dialog } from "radix-ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { GAMES, type GameId } from "@/lib/arcade/games";
import { site } from "@/lib/site";
import { ArcadeHub } from "./ArcadeHub";
import { GameShell } from "./GameShell";

export default function ArcadeOverlay({
  open,
  game,
  request,
  onOpenChange,
}: {
  open: boolean;
  game: GameId | null;
  request: number;
  onOpenChange: (open: boolean) => void;
}) {
  const [view, setView] = useState<GameId | null>(game);
  const [seen, setSeen] = useState(request);
  const escapeRef = useRef<(() => boolean) | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const hubFocus = useRef<GameId | null>(null);

  if (seen !== request) {
    setSeen(request);
    setView(game);
  }

  useEffect(() => {
    if (!open) return;
    const active = document.activeElement;
    opener.current = active instanceof HTMLElement && active !== document.body ? active : null;
    track("arcade_open", { game: game ?? "hub" });
  }, [open, request, game]);

  const back = useCallback(() => {
    setView((v) => {
      hubFocus.current = v;
      return null;
    });
  }, []);

  useEffect(() => {
    if (view !== null || hubFocus.current === null) return;
    document
      .querySelector<HTMLElement>(`[data-arcade-overlay] [data-game-card="${hubFocus.current}"]`)
      ?.focus();
    hubFocus.current = null;
  }, [view]);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[95] bg-bg" />
        <Dialog.Content
          data-arcade-overlay=""
          aria-describedby={undefined}
          onEscapeKeyDown={(e) => {
            if (escapeRef.current?.()) e.preventDefault();
          }}
          onCloseAutoFocus={(e) => {
            if (opener.current?.isConnected) {
              e.preventDefault();
              opener.current.focus();
            }
          }}
          className="fixed inset-0 z-[95] flex flex-col bg-bg text-text focus:outline-none"
        >
          <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-2.5 sm:px-6">
            <Dialog.Title className="font-mono text-sm text-text">
              <span className="text-muted">{site.wordmark}/</span>arcade
              {view ? (
                <span className="text-muted"> / {GAMES[view].title.toLowerCase().replace(/ /g, "-")}</span>
              ) : null}
            </Dialog.Title>
            <Dialog.Close
              aria-label="Close the arcade"
              className="inline-flex size-9 items-center justify-center rounded-sm border border-border text-muted transition-colors hover:border-border-2 hover:text-text pointer-coarse:size-11"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none">
                <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            </Dialog.Close>
          </header>
          {view ? (
            <div className="flex min-h-0 flex-1 flex-col">
              <GameShell key={`${view}-${request}`} id={view} onBack={back} escapeRef={escapeRef} />
            </div>
          ) : (
            <div className="min-h-0 flex-1 overflow-y-auto">
              <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
                <p className="max-w-2xl text-sm text-muted">
                  Five small games about the job: typing commands, squashing bugs, dodging a pipeline, growing
                  a branch and routing packets. Scores stay in this browser. Esc closes.
                </p>
                <div className="mt-5">
                  <ArcadeHub onPick={setView} />
                </div>
              </div>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
