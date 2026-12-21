"use client";

import { useEffect, useId, useMemo, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils/cn";

type Tier = "all" | "featured" | "also";
type Sort = "featured" | "newest";
type Filters = { q: string; tier: Tier; tech: string; sort: Sort };
export type WorkItem = {
  key: string;
  tier: Exclude<Tier, "all">;
  tech: string[];
  search: string;
  end: number;
};

const TIERS: Array<[Tier, string]> = [
  ["all", "All"],
  ["featured", "Featured"],
  ["also", "Also built"],
];
const EMPTY: Filters = { q: "", tier: "all", tech: "", sort: "featured" };
const CHANGE = "app:work-filters";

const subscribe = (fn: () => void) => {
  window.addEventListener(CHANGE, fn);
  window.addEventListener("popstate", fn);
  return () => {
    window.removeEventListener(CHANGE, fn);
    window.removeEventListener("popstate", fn);
  };
};
const readSearch = () => window.location.search;

function parse(search: string, techs: string[]): Filters {
  const p = new URLSearchParams(search);
  const tier = p.get("tier");
  const tech = p.get("tech") ?? "";
  return {
    q: (p.get("q") ?? "").slice(0, 60),
    tier: tier === "featured" || tier === "also" ? tier : "all",
    tech: techs.includes(tech) ? tech : "",
    sort: p.get("sort") === "newest" ? "newest" : "featured",
  };
}

function write(f: Filters) {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.tier !== "all") p.set("tier", f.tier);
  if (f.tech) p.set("tech", f.tech);
  if (f.sort !== "featured") p.set("sort", f.sort);
  const qs = p.toString();
  window.history.replaceState(
    window.history.state,
    "",
    `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`,
  );
  window.dispatchEvent(new Event(CHANGE));
}

export const matches = (items: WorkItem[], f: Filters) => {
  const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
  return new Set(
    items
      .filter(
        (i) =>
          (f.tier === "all" || i.tier === f.tier) &&
          (!f.tech || i.tech.includes(f.tech)) &&
          words.every((w) => i.search.includes(w)),
      )
      .map((i) => i.key),
  );
};

export function WorkFilters({ items, techs }: { items: WorkItem[]; techs: string[] }) {
  const search = useSyncExternalStore(subscribe, readSearch, () => "");
  const f = useMemo(() => parse(search, techs), [search, techs]);
  const hits = useMemo(() => matches(items, f), [items, f]);
  const total = items.length;
  const shown = hits.size;
  const id = useId();

  useEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-work-index]");
    if (!root) return;
    const end = new Map(items.map((i) => [i.key, i.end]));
    for (const el of root.querySelectorAll<HTMLElement>("[data-work-item]")) {
      const key = el.dataset.workItem ?? "";
      el.hidden = !hits.has(key);
      el.style.order = f.sort === "newest" ? String(-(end.get(key) ?? 0)) : "";
    }
    for (const section of root.querySelectorAll<HTMLElement>("[data-work-section]"))
      section.hidden = section.querySelector("[data-work-item]:not([hidden])") === null;
  }, [hits, f.sort, items]);

  const set = (patch: Partial<Filters>) => write({ ...f, ...patch });
  const active = f.q !== "" || f.tier !== "all" || f.tech !== "";

  return (
    <div
      data-work-filters=""
      className="mt-8 flex flex-col gap-4 rounded-card border border-border bg-surface p-4"
    >
      <div className="flex flex-col gap-3 md:flex-row md:items-end">
        <label className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="font-mono text-xs text-muted">Search</span>
          <input
            type="search"
            value={f.q}
            maxLength={60}
            onChange={(e) => set({ q: e.target.value })}
            placeholder="Name, idea or technology"
            className="rounded-md h-11 border border-border bg-bg px-3 text-text placeholder:text-muted focus-visible:border-border-2"
          />
        </label>
        <label className="flex flex-col gap-1.5 md:w-48">
          <span className="font-mono text-xs text-muted">Technology</span>
          <select
            value={f.tech}
            onChange={(e) => set({ tech: e.target.value })}
            className="rounded-md h-11 border border-border bg-bg px-2 text-text"
          >
            <option value="">Any</option>
            {techs.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 md:w-44">
          <span className="font-mono text-xs text-muted">Sort</span>
          <select
            value={f.sort}
            onChange={(e) => set({ sort: e.target.value as Sort })}
            className="rounded-md h-11 border border-border bg-bg px-2 text-text"
          >
            <option value="featured">Featured order</option>
            <option value="newest">Newest first</option>
          </select>
        </label>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-labelledby={`${id}-tier`} className="flex flex-wrap items-center gap-1.5">
          <span id={`${id}-tier`} className="sr-only">
            Show
          </span>
          {TIERS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={f.tier === value}
              onClick={() => set({ tier: value })}
              className={cn(
                "h-8 rounded-pill border px-3 font-mono text-xs pointer-coarse:h-11",
                f.tier === value
                  ? "border-text bg-text text-bg"
                  : "border-border text-muted hover:border-border-2 hover:text-text",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="flex items-center gap-3 font-mono text-xs text-muted">
          <span role="status" aria-live="polite">
            {shown === total ? `${total} projects` : `${shown} of ${total} projects`}
          </span>
          {active ? (
            <button
              type="button"
              onClick={() => write({ ...EMPTY, sort: f.sort })}
              className="text-link underline-offset-4 hover:underline pointer-coarse:min-h-11"
            >
              Clear
            </button>
          ) : null}
        </p>
      </div>
      {shown === 0 ? (
        <p className="text-sm text-muted">Nothing matches. Try another word or clear the filters.</p>
      ) : null}
    </div>
  );
}
