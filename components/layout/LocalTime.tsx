"use client";

import { useMinute } from "@/lib/hooks/use-minute";
import { cn } from "@/lib/utils/cn";

const formatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

export function LocalTime({ className }: { className?: string }) {
  const now = useMinute();
  return (
    <span data-visual-mask className={cn("inline-block min-w-[8ch] font-mono font-tabular", className)}>
      {now === null ? (
        <span aria-hidden="true" className="skel-shimmer inline-block h-[0.9em] w-[8ch] align-[-0.1em]" />
      ) : (
        <time dateTime={new Date(now).toISOString()}>{formatter.format(now).toUpperCase()}</time>
      )}{" "}
      IST
    </span>
  );
}
