"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

const SettingsPanel = dynamic(() => import("./SettingsPanel"), {
  ssr: false,
  loading: () => <div className="skel-shimmer h-[330px] rounded-card" />,
});

export const SETTINGS_ID = "site-settings";

export function SettingsMenu() {
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onToggle = (e: Event) => {
      const on = (e as ToggleEvent).newState === "open";
      setShown(on);
      if (on) setOpen(true);
    };
    el.addEventListener("toggle", onToggle);
    return () => el.removeEventListener("toggle", onToggle);
  }, []);
  return (
    <>
      <button
        type="button"
        popoverTarget={SETTINGS_ID}
        aria-label="Display and sound settings"
        className="tap-slop inline-flex size-8 items-center justify-center rounded-sm text-muted transition-colors hover:bg-surface hover:text-text pointer-coarse:size-11"
        data-cursor="open"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className="size-[18px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        >
          <path d="M3 6h9M15 6h2M3 14h3M9 14h8" strokeLinecap="round" />
          <circle cx="13.5" cy="6" r="1.8" />
          <circle cx="7.5" cy="14" r="1.8" />
        </svg>
      </button>
      <div
        ref={box}
        id={SETTINGS_ID}
        popover="auto"
        role={shown ? "dialog" : undefined}
        aria-label={shown ? "Settings" : undefined}
        className="fixed inset-auto top-[calc(var(--nav-height)+8px)] right-3 m-0 w-[min(340px,calc(100vw-24px))] rounded-panel glass p-5 text-text shadow-[var(--px-shadow)]"
        data-scroll-native=""
      >
        <div className="mb-4 flex items-center justify-between">
          <p className="font-display text-lg font-semibold tracking-tight">Settings</p>
          <button
            type="button"
            popoverTarget={SETTINGS_ID}
            popoverTargetAction="hide"
            className="tap-slop rounded-sm px-2 py-1 font-mono text-xs text-muted hover:text-text"
          >
            close
          </button>
        </div>
        {open ? <SettingsPanel /> : null}
      </div>
    </>
  );
}
