"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { canvasHeight, nodeSize, settle, skillSize, type Body } from "@/lib/stack/constellation";
import type { Active } from "@/lib/stack/map";
import type { StackItem, UseNode } from "@/lib/stack/usage";
import { cn } from "@/lib/utils/cn";

type Lit = { skills: string[]; nodes: string[]; pairs: ReadonlyArray<readonly [string, string]> };

type Hover = {
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onFocus: () => void;
  onBlur: () => void;
};

export function nodeSub(n: UseNode, count: number): string {
  return `${n.kind === "role" ? `${n.sub.split(" · ")[0]} · ` : ""}${count} skills`;
}

export function StackConstellation({
  items,
  nodes,
  lit,
  pinned,
  active,
  liveId,
  hoverSkill,
  hoverNode,
  pinSkill,
  pinNode,
  mark,
}: {
  items: StackItem[];
  nodes: UseNode[];
  lit: Lit;
  pinned: Active;
  active: Active;
  liveId: string;
  hoverSkill: (name: string) => Hover;
  hoverNode: (id: string) => Hover;
  pinSkill: (name: string) => void;
  pinNode: (id: string) => void;
  mark: (n: UseNode) => ReactNode;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e!.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const height = canvasHeight(width || 1100);
  const count = (id: string) => items.filter((i) => i.used.includes(id)).length;
  const bodies = useMemo<Body[]>(
    () => [
      ...nodes.map((n) => ({
        id: n.id,
        heavy: true,
        links: [],
        ...nodeSize(n.name, nodeSub(n, items.filter((i) => i.used.includes(n.id)).length)),
      })),
      ...items.map((i) => ({ id: i.name, heavy: false, links: i.used, ...skillSize(i.name) })),
    ],
    [items, nodes],
  );
  const at = useMemo(() => (width ? settle(bodies, width, height) : null), [bodies, width, height]);
  const size = useMemo(() => new Map(bodies.map((b) => [b.id, b])), [bodies]);
  const edges = useMemo(() => items.flatMap((i) => i.used.map((id) => [i.name, id] as const)), [items]);
  const dim = lit.pairs.length > 0 || lit.nodes.length > 0;

  const box = (id: string) => {
    const p = at![id]!;
    const b = size.get(id)!;
    return { left: p.x - b.w / 2, top: p.y - b.h / 2, width: b.w, height: b.h };
  };
  const line = (from: string, to: string) => ({
    x1: at![from]!.x,
    y1: at![from]!.y,
    x2: at![to]!.x,
    y2: at![to]!.y,
  });

  return (
    <div ref={wrap} data-constellation="" className="relative w-full" style={{ height }}>
      {at ? (
        <>
          <svg
            aria-hidden="true"
            data-testid="stack-lines"
            width={width}
            height={height}
            className="pointer-events-none absolute inset-0 overflow-visible"
          >
            <g data-layer="base" opacity={dim ? 0.3 : 0.9}>
              {edges.map(([skill, id]) => (
                <line
                  key={`${skill}>${id}`}
                  data-from={skill}
                  data-to={id}
                  {...line(skill, id)}
                  stroke="var(--border)"
                  strokeWidth={1}
                />
              ))}
            </g>
            {lit.pairs.map(([skill, id]) => (
              <line
                key={`lit:${skill}>${id}`}
                data-from={skill}
                data-to={id}
                {...line(skill, id)}
                stroke="var(--accent)"
                strokeWidth={1}
                pathLength={1}
                className="stack-wire"
              />
            ))}
          </svg>

          {nodes.map((n) => {
            const on = lit.nodes.includes(n.id);
            const pressed = pinned.node === n.id;
            return (
              <button
                key={n.id}
                type="button"
                data-cnode={n.id}
                data-marker={n.id}
                data-marker-kind={n.kind}
                data-cursor-label={pressed ? "Unpin" : "Pin"}
                aria-pressed={pressed}
                aria-describedby={active.node === n.id ? liveId : undefined}
                {...hoverNode(n.id)}
                onClick={() => pinNode(n.id)}
                style={box(n.id)}
                className={cn(
                  "absolute z-10 flex items-center gap-2 rounded-sm border bg-surface px-3 text-left font-mono transition-[border-color,opacity] duration-200",
                  on || pressed ? "border-accent text-text" : "border-border-2 text-text hover:border-accent",
                  dim && !on && !pressed && "opacity-40",
                )}
              >
                {mark(n)}
                <span className="min-w-0">
                  <span className="block truncate text-[13px] leading-tight">{n.name}</span>
                  <span className="block truncate text-xs leading-tight text-muted">
                    {nodeSub(n, count(n.id))}
                  </span>
                </span>
              </button>
            );
          })}

          {items.map((item) => {
            const on = lit.skills.includes(item.name);
            const pressed = pinned.skill === item.name;
            return (
              <button
                key={item.name}
                type="button"
                data-cnode={item.name}
                data-skill={item.name}
                data-cursor-label={pressed ? "Unpin" : "Pin"}
                aria-pressed={pressed}
                aria-describedby={active.skill === item.name ? liveId : undefined}
                {...hoverSkill(item.name)}
                onClick={() => pinSkill(item.name)}
                style={box(item.name)}
                className={cn(
                  "absolute flex items-center justify-center gap-1.5 rounded-pill border bg-bg px-2 font-mono text-xs whitespace-nowrap transition-[border-color,color,opacity] duration-200",
                  on || pressed
                    ? "border-accent text-text"
                    : item.used.length
                      ? "border-border text-text hover:border-border-2"
                      : "border-dashed border-border text-muted hover:text-text",
                  dim && !on && !pressed && "opacity-40",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn("size-1.5 shrink-0 rounded-pill", on || pressed ? "bg-accent" : "bg-muted")}
                />
                {item.name}
                {item.used.length ? (
                  <span className="sr-only">
                    used in {item.used.map((id) => nodes.find((n) => n.id === id)?.name ?? id).join(", ")}
                  </span>
                ) : item.elsewhere ? (
                  <span className="sr-only">{item.elsewhere.tag}</span>
                ) : null}
              </button>
            );
          })}
        </>
      ) : null}
    </div>
  );
}
