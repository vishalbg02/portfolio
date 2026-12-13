import { traceLines, type Pipeline } from "@/lib/grid/stages";
import { cn } from "@/lib/utils/cn";

export function Trace({ trace }: { trace: Pipeline }) {
  const lines = traceLines(trace);
  if (lines.length === 0) return null;
  return (
    <ol
      data-trace={trace.running ? "running" : "done"}
      aria-label="What GRID did"
      className="flex flex-wrap items-center gap-x-1.5 gap-y-1 font-mono text-[11px] text-muted"
    >
      {lines.map((l, i) => (
        <li
          key={l.step}
          data-step={l.step}
          data-state={l.state}
          className="grid-trace-step flex items-center gap-1.5"
        >
          {i > 0 ? (
            <span aria-hidden="true" className="text-border-2">
              ›
            </span>
          ) : null}
          <span
            aria-hidden="true"
            className={cn(
              "grid-trace-sq inline-block size-1.5 rounded-[1px]",
              l.state === "active" ? "bg-accent" : l.state === "error" ? "bg-danger" : "bg-grid-3",
            )}
          />
          <span className={l.state === "active" ? "text-text" : undefined}>{l.label}</span>
        </li>
      ))}
    </ol>
  );
}
