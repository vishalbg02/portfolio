import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

function Frame({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div role="status" aria-label={label} aria-busy="true" className={cn("min-h-[inherit]", className)}>
      <span className="sr-only">{label}</span>
      <div aria-hidden="true">{children}</div>
    </div>
  );
}

const Bar = ({ className }: { className?: string }) => <div className={cn("skel-shimmer h-3", className)} />;

function FieldShape({ label, tall }: { label: string; tall?: boolean }) {
  return (
    <div>
      <p className="mb-1.5 text-sm text-text">{label}</p>
      <div className={cn("rounded-sm border border-border bg-bg", tall ? "h-36" : "h-12")} />
    </div>
  );
}

export function FormSkeleton() {
  return (
    <Frame label="Loading the contact form">
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <FieldShape label="Name" />
          <FieldShape label="Email" />
        </div>
        <FieldShape label="Role / company (optional)" />
        <FieldShape label="Message" tall />
        <div className="flex items-center gap-3 pt-1">
          <div className="inline-flex h-11 items-center rounded-sm border border-border bg-surface-2 px-5 font-medium text-muted">
            Send message
          </div>
          <Bar className="w-40" />
        </div>
      </div>
    </Frame>
  );
}

export function StackSkeleton() {
  const chips = [72, 96, 64, 88, 110, 70, 84, 58, 92, 76, 66, 104, 80, 62];
  return (
    <Frame label="Loading the stack map" className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="grid content-start gap-6">
        {[0, 1, 2, 3].map((g) => (
          <div key={g} className="grid gap-3">
            <Bar className="w-28" />
            <div className="flex flex-wrap gap-2">
              {chips.slice(g * 3, g * 3 + 5).map((w, i) => (
                <div key={i} className="skel-shimmer h-8 rounded-pill" style={{ width: w }} />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="relative hidden min-h-[420px] overflow-hidden rounded-panel border border-border lg:block">
        {[
          [18, 22],
          [62, 18],
          [40, 48],
          [78, 56],
          [24, 72],
          [58, 80],
        ].map(([x, y], i) => (
          <span
            key={i}
            className="skel-shimmer absolute size-10 rounded-pill"
            style={{ left: `${x}%`, top: `${y}%` }}
          />
        ))}
      </div>
    </Frame>
  );
}

export function ActivitySkeleton({ summary }: { summary?: string }) {
  return (
    <Frame label="Loading the activity calendar" className="grid gap-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-card border border-border p-4">
            <div className="skel-shimmer h-7 w-20" />
            <Bar className="mt-3 w-24" />
          </div>
        ))}
      </div>
      <div className="overflow-hidden rounded-card border border-border p-4">
        <div
          className="grid grid-flow-col grid-rows-7 gap-[3px]"
          style={{ gridAutoColumns: "minmax(0,1fr)" }}
        >
          {Array.from({ length: 7 * 53 }, (_, i) => (
            <span key={i} className="aspect-square rounded-[2px] bg-grid-0" />
          ))}
        </div>
        {summary ? <p className="mt-4 font-mono text-xs text-muted">{summary}</p> : null}
      </div>
    </Frame>
  );
}
