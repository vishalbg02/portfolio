import { filledMetrics, type Metric } from "@/lib/content/profile-schema";
import { cn } from "@/lib/utils/cn";

export function MetricList({ metrics, className }: { metrics: Metric[]; className?: string }) {
  const shown = filledMetrics(metrics);
  if (shown.length === 0) return null;
  return (
    <dl className={cn("grid gap-x-6 gap-y-2 sm:grid-cols-2", className)} data-metrics="">
      {shown.map((m) => (
        <div key={m.label} className="min-w-0">
          <dt className="font-mono text-xs text-muted">{m.label}</dt>
          <dd className="text-sm font-medium text-text tabular-nums">{m.value}</dd>
        </div>
      ))}
    </dl>
  );
}
