"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { identityBg } from "@/components/work/identity";
import { track } from "@/lib/analytics";
import { openGrid } from "@/lib/grid/events";
import { connections, type Active } from "@/lib/stack/map";
import type { StackGroup, StackItem, UseNode } from "@/lib/stack/usage";
import { cn } from "@/lib/utils/cn";
import { StackConstellation, nodeSub } from "./StackConstellation";

const NONE: Active = { skill: null, node: null };

/** A node's square: a project's colour, or an outlined square for a role (roles have no identity colour). */
function NodeMark({ node, size = "size-2" }: { node: UseNode; size?: string }) {
  return node.kind === "project" ? (
    <span
      aria-hidden="true"
      className={cn(size, "shrink-0 rounded-[2px]", identityBg[node.id as keyof typeof identityBg])}
    />
  ) : (
    <span aria-hidden="true" className={cn(size, "shrink-0 rounded-[2px] border border-text")} />
  );
}

/**
 * The stack, two ways. Wide screens open on a constellation (StackConstellation): skills, and the places that used
 * them (the projects, and the internships that are not a project of their own), joined by a line for every real
 * connection. Hover, focus or pick a skill and its places light up with the lines in the profile that prove it; pick a
 * place and every skill it used lights up, the rest dim. The list view (the accessible alternative, and what phones
 * get) is an accordion by area, each skill showing a square per place, with the same facts under the one you tapped.
 * Every skill can ask GRID "where did he use it?". A skill nothing on the map used says where it comes from instead
 * (a leadership role, a certificate, this site, or coursework & practice), so nothing is linked that profile.ts does
 * not back up.
 */
export function StackExplorer({ groups, nodes }: { groups: StackGroup[]; nodes: UseNode[] }) {
  const liveId = useId();
  const [wide, setWide] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches,
  );
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const on = () => setWide(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const [hovered, setHovered] = useState<Active>(NONE);
  const [pinned, setPinned] = useState<Active>(NONE);
  const [open, setOpen] = useState<string | null>(groups[0]?.id ?? null);
  const [view, setView] = useState<"map" | "list">("map");
  const active: Active = {
    skill: hovered.skill ?? (hovered.node ? null : pinned.skill),
    node: hovered.node ?? (hovered.skill ? null : pinned.node),
  };
  const lit = connections(groups, active);
  const items = groups.flatMap((g) => g.items);
  const activeItem = items.find((i) => i.name === active.skill) ?? null;
  const activeNode = nodes.find((n) => n.id === active.node) ?? null;
  const litNodes = nodes.filter((n) => lit.nodes.includes(n.id));
  const nodeName = (id: string) => nodes.find((n) => n.id === id)?.name ?? id;

  // The matching project cards elsewhere on the page light up too.
  useEffect(() => {
    const cards = document.querySelectorAll<HTMLElement>("[data-project]");
    cards.forEach((c) => {
      if (lit.nodes.includes(c.dataset.project ?? "")) c.setAttribute("data-stack-hit", "true");
      else c.removeAttribute("data-stack-hit");
    });
    return () => cards.forEach((c) => c.removeAttribute("data-stack-hit"));
  }, [lit.nodes]);

  const pinSkill = (name: string) => {
    const next = pinned.skill === name ? null : name;
    if (next) track("stack_skill_select", { kind: "skill", skill: name });
    setPinned({ skill: next, node: null });
  };
  const pinNode = (id: string) => {
    const next = pinned.node === id ? null : id;
    if (next) track("stack_skill_select", { kind: "project", project: id });
    setPinned({ skill: null, node: next });
  };

  const hoverSkill = (name: string) => ({
    onMouseEnter: () => setHovered({ skill: name, node: null }),
    onMouseLeave: () => setHovered(NONE),
    onFocus: () => setHovered({ skill: name, node: null }),
    onBlur: () => setHovered(NONE),
  });
  const hoverNode = (id: string) => ({
    onMouseEnter: () => setHovered({ skill: null, node: id }),
    onMouseLeave: () => setHovered(NONE),
    onFocus: () => setHovered({ skill: null, node: id }),
    onBlur: () => setHovered(NONE),
  });

  const skillRow = (item: StackItem) => {
    const on = lit.skills.includes(item.name);
    const pressed = pinned.skill === item.name;
    return (
      <button
        type="button"
        aria-pressed={pressed}
        aria-describedby={active.skill === item.name ? liveId : undefined}
        {...hoverSkill(item.name)}
        onClick={() => pinSkill(item.name)}
        className={cn(
          "flex min-h-6 w-full items-center justify-between gap-3 rounded-sm border px-2.5 text-left font-mono text-[13px] transition-colors max-lg:min-h-11 pointer-coarse:min-h-11",
          on || pressed
            ? "border-accent bg-grid-1/40 text-text"
            : item.used.length
              ? "border-transparent text-text hover:border-border-2"
              : "border-transparent text-muted hover:border-border-2 hover:text-text",
        )}
      >
        <span>{item.name}</span>
        <span className="flex shrink-0 items-center gap-1">
          {item.used.map((id) => {
            const node = nodes.find((n) => n.id === id);
            return node ? <NodeMark key={id} node={node} /> : null;
          })}
          {item.used.length ? (
            <span className="sr-only">used in {item.used.map(nodeName).join(", ")}</span>
          ) : item.elsewhere ? (
            <span className="text-[10px] tracking-[0.08em] text-muted uppercase">{item.elsewhere.tag}</span>
          ) : null}
        </span>
      </button>
    );
  };

  const detail = (
    <div id={liveId} aria-live="polite" className="min-h-9 font-mono text-xs text-muted">
      {activeItem ? (
        <>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            {activeItem.used.length ? (
              <>
                <span>
                  <span className="text-text">{activeItem.name}</span> used in
                </span>
                {litNodes.map((n) => (
                  <Link
                    key={n.id}
                    href={n.href}
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-pill border border-border px-2.5 py-1 text-text transition-colors hover:border-border-2"
                  >
                    <NodeMark node={n} />
                    {n.name}
                    {n.kind === "role" ? <span className="text-muted">· {n.sub.split(" · ")[0]}</span> : null}
                  </Link>
                ))}
              </>
            ) : (
              <span className="max-w-[60ch] text-[13px] leading-snug">
                <span className="text-text">{activeItem.name}</span>: {activeItem.elsewhere?.text}
              </span>
            )}
            <button
              type="button"
              data-cursor-label="Ask GRID"
              onClick={() => openGrid({ question: `Where did he use ${activeItem.name}?` })}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-pill border border-border-2 px-2.5 py-1 text-text transition-colors hover:border-accent hover:text-accent pointer-coarse:min-h-11"
            >
              <span aria-hidden="true" className="text-accent">
                ?
              </span>
              Ask GRID where
            </button>
          </div>
          {Object.keys(activeItem.evidence).length ? (
            <ul data-evidence="" className="mt-3 max-w-[80ch] space-y-1.5 text-[13px] leading-snug">
              {Object.entries(activeItem.evidence).map(([id, text]) => (
                <li key={id} className="flex gap-2">
                  <span className="shrink-0 text-text">{nodeName(id)}:</span>
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : activeNode ? (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span>
            <span className="text-text">{activeNode.name}</span>
            {activeNode.kind === "role" ? ` (${activeNode.sub})` : ""} used {lit.skills.length} of these
            skills
          </span>
          <Link
            href={activeNode.href}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-pill border border-border px-2.5 py-1 text-text transition-colors hover:border-border-2"
          >
            {activeNode.kind === "project" ? "Case study →" : "Experience →"}
          </Link>
        </p>
      ) : (
        <p>
          <span
            className="mr-1.5 inline-block size-1.5 rounded-pill bg-accent align-middle"
            aria-hidden="true"
          />
          Point at a skill to see where it was used, or pick a project or internship to see its skills.
        </p>
      )}
    </div>
  );

  const marker = (n: UseNode) => {
    const on = lit.nodes.includes(n.id);
    const count = items.filter((i) => i.used.includes(n.id)).length;
    return (
      <button
        type="button"
        data-marker={n.id}
        data-marker-kind={n.kind}
        aria-pressed={pinned.node === n.id}
        aria-describedby={active.node === n.id ? liveId : undefined}
        {...hoverNode(n.id)}
        onClick={() => pinNode(n.id)}
        className={cn(
          "inline-flex items-center gap-2 rounded-sm border text-left font-mono text-xs transition-colors",
          "min-h-11 px-3 md:pointer-fine:min-h-9",
          on ? "border-accent bg-grid-1/40 text-text" : "border-border-2 text-text hover:border-accent",
        )}
      >
        <NodeMark node={n} size="size-2.5" />
        <span className="min-w-0 flex-1">
          <span className="block text-[13px]">{n.name}</span>
          <span className="sr-only">, {nodeSub(n, count)}</span>
        </span>
      </button>
    );
  };

  const toggle = wide ? (
    <div
      role="group"
      aria-label="Stack view"
      className="mb-4 inline-flex rounded-pill border border-border p-0.5"
    >
      {(
        [
          ["map", "Constellation"],
          ["list", "List"],
        ] as const
      ).map(([v, text]) => (
        <button
          key={v}
          type="button"
          aria-pressed={view === v}
          onClick={() => setView(v)}
          className={cn(
            "min-h-7 rounded-pill px-3 font-mono text-xs transition-colors",
            view === v ? "bg-surface-2 text-text" : "text-muted hover:text-text",
          )}
        >
          {text}
        </button>
      ))}
    </div>
  ) : null;

  if (wide && view === "map") {
    return (
      <div>
        {toggle}
        <StackConstellation
          items={items}
          nodes={nodes}
          lit={lit}
          pinned={pinned}
          active={active}
          liveId={liveId}
          hoverSkill={hoverSkill}
          hoverNode={hoverNode}
          pinSkill={pinSkill}
          pinNode={pinNode}
          mark={(n) => <NodeMark node={n} size="size-2.5" />}
        />
        <div className="mt-6 border-t border-border pt-4">{detail}</div>
      </div>
    );
  }

  // The list: phones, and the accessible alternative to the constellation on wide screens.
  return (
    <div>
      {toggle}
      <ul className="space-y-2">
        {groups.map((g) => {
          const expanded = open === g.id;
          return (
            <li key={g.id} className="rounded-card border border-border bg-surface">
              <h3>
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={`${liveId}-${g.id}`}
                  onClick={() => setOpen(expanded ? null : g.id)}
                  className="flex min-h-12 w-full items-center justify-between gap-3 px-4 text-left font-mono text-xs tracking-[0.12em] text-muted uppercase"
                >
                  <span>{g.label}</span>
                  <span className="flex items-center gap-3">
                    <span className="tracking-normal normal-case">{g.items.length}</span>
                    <span aria-hidden="true" className={cn("transition-transform", expanded && "rotate-90")}>
                      ›
                    </span>
                  </span>
                </button>
              </h3>
              <div id={`${liveId}-${g.id}`} hidden={!expanded} className="px-2 pb-2">
                <ul>
                  {g.items.map((item) => (
                    <li key={item.name}>
                      {skillRow(item)}
                      {pinned.skill === item.name ? <div className="px-2.5 py-2">{detail}</div> : null}
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-6 border-t border-border pt-4">
        <p className="mb-3 font-mono text-[11px] tracking-[0.12em] text-muted uppercase">Used in</p>
        <ul className="flex flex-wrap gap-2">
          {nodes.map((n) => (
            <li key={n.id}>{marker(n)}</li>
          ))}
        </ul>
        {pinned.node ? <div className="mt-4">{detail}</div> : null}
      </div>
    </div>
  );
}
