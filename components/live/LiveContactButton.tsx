"use client";

import type { ReactNode } from "react";
import { usePresence } from "@/lib/live/use-presence";
import { cn } from "@/lib/utils/cn";
import { PresenceChip } from "./PresenceChip";

/**
 * The Contact section's first action: message Vishal live. The button is a plain `data-live-open` element that GridHost
 * answers, so this island only fetches the presence chip after the page is up. Space for the chip is reserved, so
 * nothing moves when it arrives. `avatar` is Vishal's pixel portrait, rendered on the server (PixelAvatar) and passed in,
 * so the portrait data stays out of this island's bundle; the presence dot sits on its corner.
 */
export function LiveContactButton({ avatar }: { avatar?: ReactNode }) {
  const presence = usePresence();
  const online = presence?.configured && presence.state === "online";
  return (
    <div className="rounded-card border border-border bg-surface p-4">
      <div className="flex items-center gap-3">
        {avatar ? (
          <span className="relative shrink-0 rounded-sm border border-border bg-bg p-0.5">
            {avatar}
            {presence?.configured ? (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute -right-1 -bottom-1 size-2.5 rounded-pill ring-2 ring-surface",
                  online ? "bg-accent" : "border border-muted bg-surface",
                )}
              />
            ) : null}
          </span>
        ) : null}
        <button
          type="button"
          data-live-open=""
          className="btn-fill inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-sm border border-accent bg-accent px-4 font-medium text-bg [--fill:var(--grid-4)] motion-reduce:hover:brightness-110"
        >
          Message Vishal
          <span aria-hidden="true">→</span>
        </button>
      </div>
      <p className="mt-2.5 min-h-4 text-center">
        {presence?.configured ? (
          <PresenceChip presence={presence} />
        ) : (
          <span className="font-mono text-[11px] text-muted">
            Leave a message: it goes to his phone and inbox.
          </span>
        )}
      </p>
    </div>
  );
}
