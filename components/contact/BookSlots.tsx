"use client";

import { useEffect, useState } from "react";
import { groupSlots, slotHref, type SlotDay } from "@/lib/booking";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils/cn";

type State = { kind: "loading" } | { kind: "ready"; days: SlotDay[] } | { kind: "none" };

const readZone = () => {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const name =
    new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "long" })
      .formatToParts(new Date())
      .find((p) => p.type === "timeZoneName")?.value ?? tz;
  return { tz, name };
};
const chip =
  "inline-flex min-h-10 items-center justify-center rounded-sm border border-border px-2 font-mono text-xs text-text transition-colors hover:border-accent hover:text-text pointer-coarse:min-h-11";

export function BookSlots({
  calLink,
  className,
  compact = false,
}: {
  calLink: string;
  className?: string;
  compact?: boolean;
}) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [{ tz, name: zoneName }] = useState(readZone);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/slots", { signal: ctrl.signal })
      .then((r) => (r.ok ? (r.json() as Promise<{ slots?: unknown }>) : null))
      .then((body) => {
        const slots = Array.isArray(body?.slots)
          ? body.slots.filter((s): s is string => typeof s === "string")
          : [];
        const days = groupSlots(slots, tz, Date.now(), compact ? { days: 2, perDay: 3 } : undefined);
        setState(days.length > 0 ? { kind: "ready", days } : { kind: "none" });
      })
      .catch((e: unknown) => {
        if ((e as Error).name !== "AbortError") setState({ kind: "none" });
      });
    return () => ctrl.abort();
  }, [tz, compact]);

  return (
    <div className={cn("flex flex-col gap-3", className)} data-testid="book-slots" data-state={state.kind}>
      {compact ? null : (
        <p className="text-sm text-muted">
          A 15-minute video call. Pick a time and Cal.com asks for your name and email to confirm it.
        </p>
      )}
      <div className={compact ? "min-h-[128px]" : "min-h-[188px]"} aria-busy={state.kind === "loading"}>
        {state.kind === "loading" ? (
          <div className="grid gap-3" aria-hidden="true">
            {(compact ? [0, 1] : [0, 1, 2]).map((i) => (
              <div key={i} className="grid gap-2">
                <span className="h-3 w-24 rounded-sm bg-surface-2" />
                <span className="h-10 rounded-sm bg-surface-2" />
              </div>
            ))}
          </div>
        ) : state.kind === "ready" ? (
          <div className="grid gap-4">
            <p className="font-mono text-[11px] text-muted">Next free times · shown in {zoneName}</p>
            {state.days.map((d) => (
              <div key={d.key}>
                <p className="mb-1.5 text-sm text-text">{d.label}</p>
                <ul className="flex flex-wrap gap-2">
                  {d.slots.map((s) => (
                    <li key={s.iso}>
                      <a
                        href={slotHref(calLink, s.iso, tz)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={cn(chip, "min-w-[5.75rem] whitespace-nowrap")}
                        onClick={() => track("book_call", { from: "slot" })}
                        aria-label={`Book ${d.label} at ${s.label} on Cal.com (opens in a new tab)`}
                      >
                        {s.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted" data-testid="book-fallback">
            Free times can&apos;t be shown here right now. The booking page has them all.
          </p>
        )}
      </div>
      {compact ? null : (
        <a
          href={calLink}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-1 self-start text-sm text-link underline-offset-4 hover:underline"
          onClick={() => track("book_call", { from: "link" })}
        >
          {state.kind === "ready" ? "See every time on Cal.com" : "Book a 15-min call on Cal.com"}
          <span aria-hidden="true">↗</span>
        </a>
      )}
    </div>
  );
}
