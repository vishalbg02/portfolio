"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { GAMES } from "@/lib/arcade/games";
import {
  canLink,
  linkKey,
  nodeOf,
  parOf,
  send,
  toggleLink,
  type Level,
  type SendResult,
} from "@/lib/arcade/packet";
import { play } from "@/lib/sound";
import { cursorProps } from "../cursor";
import { kbd, primary, quiet } from "../styles";

const UNIT = 64;
const PAD = 34;
const HOP_MS = 260;

function bounds(level: Level) {
  const xs = level.nodes.map((n) => n.x);
  const ys = level.nodes.map((n) => n.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  return {
    minX,
    minY,
    w: (Math.max(...xs) - minX) * UNIT + PAD * 2,
    h: (Math.max(...ys) - minY) * UNIT + PAD * 2,
  };
}

export type Solved = { stars: number; path: string[]; cables: number };

export function PacketBoard({
  level,
  paused,
  calm,
  big,
  onSolved,
  done: doneActions,
}: {
  level: Level;
  paused: boolean;
  calm: boolean;
  big?: boolean;
  onSolved: (s: Solved) => void;
  done: (s: Solved, retry: () => void) => ReactNode;
}) {
  const [laid, setLaid] = useState<string[]>([]);
  const [result, setResult] = useState<SendResult | null>(null);
  const [hop, setHop] = useState(-1);
  const [note, setNote] = useState<string | null>(null);
  const sendRef = useRef<() => void>(() => {});
  const par = useMemo(() => parOf(level), [level]);
  const box = useMemo(() => bounds(level), [level]);
  const px = (x: number) => (x - box.minX) * UNIT + PAD;
  const py = (y: number) => (y - box.minY) * UNIT + PAD;
  const sent = result !== null;
  const animating = sent && hop >= 0 && "path" in result && hop < result.path.length - 1;

  const toggle = (link: [string, string]) => {
    if (paused || sent) return;
    const t = toggleLink(level, laid, link);
    if (t.refused === "budget") setNote(`Out of cable: this network has ${level.budget}. Remove one first.`);
    else if (t.refused === "offline") setNote("That node is offline. It can't take a cable.");
    else {
      setNote(null);
      play("tick");
    }
    setLaid(t.laid);
  };

  const fire = useCallback(() => {
    if (paused || sent) return;
    const r = send(level, laid);
    setResult(r);
    setNote(null);
    if (r.ok === false && r.reason === "no-route") return setHop(-1);
    setHop(calm ? r.path.length - 1 : 0);
    if (r.ok) onSolved({ stars: r.stars, path: r.path, cables: laid.length });
  }, [paused, sent, level, laid, calm, onSolved]);

  const retry = useCallback(() => {
    setLaid([]);
    setResult(null);
    setHop(-1);
    setNote(null);
  }, []);

  useEffect(() => {
    sendRef.current = fire;
  }, [fire]);

  useEffect(() => {
    if (!animating || paused) return;
    const t = window.setTimeout(() => setHop((h) => h + 1), HOP_MS);
    return () => window.clearTimeout(t);
  }, [animating, hop, paused]);

  useEffect(() => {
    if (!result || animating || hop < 0) return;
    play(result.ok ? "tap" : "click");
  }, [result, animating, hop]);

  useEffect(() => {
    if (paused) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "s" || e.key === "S") && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        sendRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [paused]);

  const dropped = result && !result.ok && result.reason === "dropped" && !animating ? result.at : null;
  const packetAt =
    result && "path" in result && hop >= 0
      ? nodeOf(level, result.path[Math.min(hop, result.path.length - 1)]!)
      : null;
  const done = result?.ok && !animating;

  return (
    <>
      <div className="min-h-0 rounded-card border border-border bg-surface p-2">
        <svg
          viewBox={`0 0 ${box.w} ${box.h}`}
          className={`mx-auto block h-auto w-full ${big ? "max-h-[60vh]" : "max-h-[52vh]"}`}
          role="group"
          aria-label={`Network for ${level.title}. Source ${level.src}, destination ${level.dst}.`}
        >
          {level.links.map((link) => {
            const [a, b] = link;
            const key = linkKey(a, b);
            const on = laid.includes(key);
            const usable = canLink(level, link);
            const p = nodeOf(level, a);
            const q = nodeOf(level, b);
            return (
              <g
                key={key}
                role="button"
                tabIndex={usable && !sent ? 0 : -1}
                aria-pressed={on}
                aria-disabled={!usable || sent}
                aria-label={`Cable ${a} to ${b}${usable ? "" : ", offline"}`}
                data-link={key}
                {...cursorProps(GAMES.packet.pointer)}
                data-cursor-label={on ? "Unlink" : "Link"}
                className="cursor-pointer outline-none focus-visible:[&>line:last-child]:stroke-text"
                onClick={() => toggle(link)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    toggle(link);
                  }
                }}
              >
                <line
                  x1={px(p.x)}
                  y1={py(p.y)}
                  x2={px(q.x)}
                  y2={py(q.y)}
                  stroke="transparent"
                  strokeWidth={22}
                />
                <line
                  x1={px(p.x)}
                  y1={py(p.y)}
                  x2={px(q.x)}
                  y2={py(q.y)}
                  stroke={on ? "var(--accent)" : "var(--border-2)"}
                  strokeWidth={on ? 3.5 : 2}
                  strokeDasharray={on ? undefined : usable ? "5 5" : "1 6"}
                  opacity={usable ? 1 : 0.5}
                />
              </g>
            );
          })}
          {level.nodes.map((node) => {
            const gone = node.state === "down" || (sent && node.state === "unstable");
            const isSrc = node.id === level.src;
            const isDst = node.id === level.dst;
            return (
              <g key={node.id} data-node={node.id} data-state={gone ? "down" : node.state} aria-hidden="true">
                {isDst ? (
                  <circle
                    cx={px(node.x)}
                    cy={py(node.y)}
                    r={20}
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth={1.5}
                  />
                ) : null}
                <circle
                  cx={px(node.x)}
                  cy={py(node.y)}
                  r={14}
                  fill={isSrc ? "var(--accent)" : gone ? "var(--surface-2)" : "var(--bg)"}
                  stroke={
                    node.state === "unstable" ? "var(--muted)" : isSrc ? "var(--accent)" : "var(--border-2)"
                  }
                  strokeWidth={1.5}
                  strokeDasharray={node.state === "unstable" ? "3 3" : undefined}
                  opacity={gone ? 0.45 : 1}
                  className="transition-opacity duration-300"
                />
                <text
                  x={px(node.x)}
                  y={py(node.y) + 4}
                  textAnchor="middle"
                  className="font-mono"
                  fontSize="12"
                  fill={isSrc ? "var(--bg)" : "var(--text)"}
                  opacity={gone ? 0.6 : 1}
                >
                  {node.state === "down" || (gone && node.state === "unstable") ? "×" : node.id}
                </text>
                {node.state === "unstable" && !gone ? (
                  <text
                    x={px(node.x) + 16}
                    y={py(node.y) - 12}
                    fontSize="12"
                    fill="var(--muted)"
                    className="font-mono"
                  >
                    ~
                  </text>
                ) : null}
              </g>
            );
          })}
          {packetAt ? (
            <circle
              cx={px(packetAt.x)}
              cy={py(packetAt.y)}
              r={6}
              fill="var(--text)"
              className={calm ? undefined : "transition-[cx,cy] duration-200 ease-out"}
              data-packet=""
            />
          ) : null}
        </svg>
      </div>
      <p className="font-mono text-xs text-muted">
        <span className="text-text">{laid.length}</span>/{level.budget} cables · par {par} · ● source{" "}
        <span aria-hidden="true">◎</span> destination · ~ unstable · × offline
      </p>
      <div aria-live="polite" className="min-h-6 text-sm" data-packet-result="">
        {note ? <p className="text-text">{note}</p> : null}
        {!animating && result?.ok === false && result.reason === "no-route" ? (
          <p className="text-text">No route yet: the cables don&apos;t connect ● to ◎.</p>
        ) : null}
        {dropped ? (
          <p className="text-text">
            Packet lost: node {dropped} dropped out mid-route. Unstable nodes go offline when you send.
          </p>
        ) : null}
        {done && result.ok ? (
          <p className="text-text">
            Delivered in {result.path.length - 1} hops with {laid.length} cables.{" "}
            <span className="text-accent">{"★".repeat(result.stars)}</span>
            <span className="text-muted">{"☆".repeat(3 - result.stars)}</span>
            <span className="sr-only"> {result.stars} of 3 stars</span>
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2 pb-2">
        {!sent ? (
          <>
            <button type="button" className={primary} onClick={fire} aria-keyshortcuts="S">
              Send packet
            </button>
            <button type="button" className={quiet} onClick={() => setLaid([])} disabled={laid.length === 0}>
              Clear cables
            </button>
          </>
        ) : done && result.ok ? (
          doneActions({ stars: result.stars, path: result.path, cables: laid.length }, retry)
        ) : !animating ? (
          <button type="button" className={primary} onClick={retry}>
            Try again
          </button>
        ) : null}
        <span className="self-center font-mono text-[11px] text-muted pointer-coarse:hidden">
          <span className={kbd}>Tab</span> to a cable, <span className={kbd}>Enter</span> lays it,{" "}
          <span className={kbd}>S</span> sends
        </span>
      </div>
    </>
  );
}
