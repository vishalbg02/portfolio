"use client";

import { useEffect, useRef } from "react";
import { BREAK_KEY } from "@/lib/arcade/break";
import { primary, quiet } from "./styles";

const SHOW_MS = 25_000;

function rememberDismissed() {
  try {
    window.sessionStorage.setItem(BREAK_KEY, "dismissed");
  } catch {
    return;
  }
}

export default function BreakPrompt({ onPlay, onDismiss }: { onPlay: () => void; onDismiss: () => void }) {
  const dismiss = useRef(onDismiss);

  useEffect(() => {
    dismiss.current = onDismiss;
  });

  useEffect(() => {
    const close = () => {
      rememberDismissed();
      dismiss.current();
    };
    const t = window.setTimeout(close, SHOW_MS);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const no = () => {
    rememberDismissed();
    onDismiss();
  };

  return (
    <aside
      aria-label="Take a break"
      data-break-prompt=""
      className="break-prompt fixed bottom-4 left-4 z-[60] w-[min(20rem,calc(100vw-2rem))] rounded-card border border-border bg-surface p-4 print:hidden"
    >
      <p className="text-sm text-text" role="status">
        You&apos;ve been reading for a while. Take a two-minute break in the arcade?
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={primary} onClick={onPlay}>
          Open the arcade
        </button>
        <button type="button" className={quiet} onClick={no}>
          Not now
        </button>
      </div>
    </aside>
  );
}
