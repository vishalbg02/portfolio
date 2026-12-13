"use client";

import { useMinute } from "@/lib/hooks/use-minute";
import { relativeTime } from "@/lib/utils/relative-time";

export function Ago({ iso }: { iso: string | null }) {
  const now = useMinute();
  if (!iso) return <span className="text-muted">unknown</span>;
  if (now === null)
    return <span aria-hidden="true" className="skel-shimmer inline-block h-[0.9em] w-[9ch] align-[-0.1em]" />;
  return <time dateTime={iso}>{relativeTime(iso, now)}</time>;
}
