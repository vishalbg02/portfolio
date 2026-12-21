"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/Button";

type Ranked = Array<{ value: string; count: number }>;
type Data = { asked: Ranked; unanswered: Ranked; projects: Ranked; stored: boolean };

const ERRORS: Record<number, string> = {
  401: "That key is not right.",
  404: "Insights are not switched on for this site (no key is set).",
  429: "Too many tries. Wait a few minutes.",
};

function List({ title, rows, empty }: { title: string; rows: Ranked; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <section aria-label={title} className="rounded-card border border-border bg-surface p-4">
      <h2 className="font-mono text-[11px] tracking-[0.1em] text-muted uppercase">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-muted">{empty}</p>
      ) : (
        <ol className="mt-2 space-y-1.5">
          {rows.map((r) => (
            <li key={r.value} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-sm">
              <span className="min-w-0">
                <span className="block truncate text-text">{r.value}</span>
                <span aria-hidden="true" className="mt-0.5 block h-1 rounded-[1px] bg-border">
                  <span
                    className="block h-full rounded-[1px] bg-accent"
                    style={{ width: `${(r.count / max) * 100}%` }}
                  />
                </span>
              </span>
              <span className="font-mono text-xs text-muted tabular-nums">{r.count}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function InsightsDashboard() {
  const id = useId();
  const [key, setKey] = useState("");
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/grid/insights", { headers: { Authorization: `Bearer ${key.trim()}` } });
      if (!res.ok) {
        setData(null);
        setError(ERRORS[res.status] ?? "Couldn't load the insights.");
        return;
      }
      setData((await res.json()) as Data);
    } catch {
      setError("Couldn't reach the server.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-8 space-y-6">
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void load();
        }}
      >
        <label htmlFor={`${id}-key`} className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm text-text">
          Insights key
          <input
            id={`${id}-key`}
            type="password"
            autoComplete="off"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            className="min-h-11 rounded-sm border border-border bg-bg px-3 font-mono text-sm text-text hover:border-border-2 focus:border-accent focus:outline-none"
          />
        </label>
        <Button type="submit" disabled={busy || !key.trim()}>
          {busy ? "Loading…" : "Show"}
        </Button>
      </form>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      {data ? (
        <div className="space-y-4">
          {!data.stored ? (
            <p className="text-sm text-muted">No store is configured, so nothing has been kept.</p>
          ) : null}
          <List title="Top questions" rows={data.asked} empty="No shared questions yet." />
          <List title="Unanswered questions" rows={data.unanswered} empty="Nothing unanswered." />
          <List title="Projects asked about" rows={data.projects} empty="No projects yet." />
        </div>
      ) : null}
    </div>
  );
}
