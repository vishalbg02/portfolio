"use client";

import { localTime, nightHint, reachStatus } from "@/lib/availability";
import { useMinute } from "@/lib/hooks/use-minute";
import { cn } from "@/lib/utils/cn";

export function ReachLine({ className }: { className?: string }) {
  const now = useMinute();
  const reach = reachStatus();
  const hint = now === null ? null : nightHint(now);
  return (
    <div data-testid="reach-line" data-state={reach.state} className={cn("text-sm", className)}>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs text-muted">
        <span className="inline-flex items-center gap-1.5 text-text">
          <span
            aria-hidden="true"
            className={cn(
              "inline-block size-2 rounded-full",
              reach.state === "available" ? "bg-accent" : "bg-muted",
            )}
          />
          {reach.label}
        </span>
        <span aria-hidden="true">·</span>
        <span>
          {now === null ? "Local time" : localTime(now)} in {reach.city}
        </span>
      </p>
      <p className="mt-1.5 text-muted">
        {reach.reply}
        {hint ? ` ${hint}` : ""}
      </p>
    </div>
  );
}
