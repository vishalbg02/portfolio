"use client";

import {
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { requestTick } from "@/lib/pointer/loop";
import { Peer } from "./LanSymphonyBeat";
import {
  DONE,
  NEAR,
  PEERS,
  RANGE,
  START,
  clampPt,
  describe,
  flingVelocity,
  glide,
  links,
  nearestPeer,
  sees,
  type Layout,
  type PeerId,
  type Pt,
  type Sample,
} from "@/lib/work/lan-sim";

type Ping = { id: number; from: Pt; to: Pt };

const C = "var(--id-lansymphony)";
const mono = { fontFamily: "var(--font-mono)" } as CSSProperties;
const reduceQuery = "(prefers-reduced-motion: reduce)";

/** A padlock at (x, y): the shackle drops into the body when it closes. */
function Lock({ x, y, closed }: { x: number; y: number; closed: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`} data-lock={closed ? "closed" : "open"}>
      <path
        d={closed ? "M-7 -2v-6a7 7 0 0 1 14 0v6" : "M-7 -2v-6a7 7 0 0 1 14 0v-3"}
        fill="none"
        stroke={closed ? C : "var(--muted)"}
        strokeWidth="2.5"
        className="lan-shackle"
      />
      <rect
        x="-10"
        y="-2"
        width="20"
        height="15"
        rx="2.5"
        fill={closed ? C : "var(--surface)"}
        stroke={closed ? C : "var(--muted)"}
        strokeWidth="2.5"
      />
    </g>
  );
}

/**
 * LanSymphony's protocol, to play with: drag the four peers (or use the buttons). Peers in range list each other
 * (UDP broadcast on 9998), both locks close at once (the same passphrase gives the same key with PBKDF2, so there is
 * no key exchange), and a Fernet token crosses on TCP 9999. Motion is CSS only and runs only on the active beat;
 * with reduced motion it starts in its final state and nothing moves.
 */
export function LanSim() {
  const reduce = useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(reduceQuery);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(reduceQuery).matches,
    () => false,
  );
  const [layout, setLayout] = useState<Layout | null>(null);
  const pos: Layout = layout ?? (reduce ? DONE : START);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<PeerId | null>(null);
  const prev = useRef<Sample | null>(null);
  const last = useRef<Sample | null>(null);
  const flight = useRef(0);
  const [ping, setPing] = useState<Ping | null>(null);
  const ls = links(pos);

  const seen = sees(pos);

  const toSvg = (e: { clientX: number; clientY: number }) => {
    const m = svg.current?.getScreenCTM();
    if (!m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };
  const place = (id: PeerId, p: Pt) => setLayout((l) => ({ ...(l ?? pos), [id]: clampPt(p) }));
  const onDown = (id: PeerId) => (e: PointerEvent<SVGGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    flight.current++;
    drag.current = id;
    prev.current = last.current = null;
  };
  const onMove = (e: PointerEvent<SVGGElement>) => {
    const id = drag.current;
    const p = id ? toSvg(e) : null;
    if (!id || !p) return;
    prev.current = last.current;
    last.current = { p, t: e.timeStamp };
    place(id, p);
  };
  const onUp = (e: PointerEvent<SVGGElement>) => {
    const id = drag.current;
    drag.current = null;
    const v = reduce ? null : flingVelocity(prev.current, last.current, e.timeStamp);
    if (!id || !v) return;
    const run = ++flight.current;
    let p = last.current!.p;
    let vel = v;
    let at = 0;
    requestTick((now) => {
      if (run !== flight.current) return false;
      const step = glide(p, vel, at ? Math.min(now - at, 48) : 16);
      at = now;
      p = step.p;
      vel = step.v;
      place(id, p);
      return !step.done;
    });
  };
  const onBackground = (e: MouseEvent<SVGRectElement>) => {
    const to = reduce ? null : toSvg(e);
    if (!to) return;
    const from = pos[nearestPeer(pos, to)];
    setPing((last) => ({ id: (last?.id ?? 0) + 1, from, to }));
  };
  const cancelFlight = () => {
    flight.current++;
    drag.current = null;
  };
  const connect = (who: "B" | "D") => {
    cancelFlight();
    setLayout({ ...pos, [who]: NEAR[who]! });
  };
  const reset = () => {
    cancelFlight();
    setLayout(START);
  };

  return (
    <div
      className="lan-sim relative size-full"
      data-lan-sim=""
      data-links={ls.map((l) => l.join("")).join(" ")}
    >
      <svg
        ref={svg}
        viewBox="0 0 960 600"
        role="group"
        aria-label="Interactive illustration of the protocol."
        className="ill block size-full touch-none select-none"
      >
        <rect
          width="960"
          height="600"
          fill="var(--bg)"
          data-cursor="link"
          data-cursor-label="Send a packet"
          data-lan-bg=""
          onClick={onBackground}
        />
        <text x="28" y="44" fontSize="22" fill="var(--muted)" style={mono}>
          UDP 9998 · every 3 s{reduce ? "" : " (sped up)"}
        </text>

        {/* each peer's broadcast: a ring that reaches as far as "the same network" does */}
        {PEERS.map((id, i) => (
          <circle
            key={`r${id}`}
            className="lan-ring"
            style={{ ["--i" as string]: i } as CSSProperties}
            cx={pos[id].x}
            cy={pos[id].y}
            r={RANGE / 2}
            fill="none"
            stroke={C}
            strokeOpacity="0.5"
            strokeWidth="2"
            strokeDasharray="6 8"
          />
        ))}

        {ls.map(([a, b], i) => {
          const pa = pos[a];
          const pb = pos[b];
          return (
            <g key={`${a}${b}`} data-link={`${a}${b}`}>
              <line
                x1={pa.x}
                y1={pa.y}
                x2={pb.x}
                y2={pb.y}
                stroke={C}
                strokeWidth="3.5"
                strokeOpacity="0.8"
              />
              <g
                className="lan-packet"
                transform={`translate(${pa.x} ${pa.y})`}
                style={
                  {
                    ["--dx" as string]: `${pb.x - pa.x}px`,
                    ["--dy" as string]: `${pb.y - pa.y}px`,
                    ["--i" as string]: i,
                  } as CSSProperties
                }
              >
                <g
                  className="lan-packet-body"
                  style={
                    reduce
                      ? { transform: `translate(${(pb.x - pa.x) / 2}px, ${(pb.y - pa.y) / 2}px)` }
                      : undefined
                  }
                >
                  <rect
                    x="-62"
                    y="-32"
                    width="124"
                    height="26"
                    rx="5"
                    fill="var(--surface)"
                    stroke={C}
                    strokeWidth="2"
                  />
                  <text x="0" y="-13" fontSize="16" fill="var(--text)" textAnchor="middle" style={mono}>
                    gAAAAA…
                  </text>
                  <text x="0" y="12" fontSize="14" fill="var(--muted)" textAnchor="middle" style={mono}>
                    TCP 9999
                  </text>
                </g>
              </g>
            </g>
          );
        })}

        {PEERS.map((id) => {
          const p = pos[id];
          const list = seen[id];
          return (
            <g
              key={id}
              data-peer={id}
              data-cursor="drag"
              className="cursor-grab active:cursor-grabbing"
              onPointerDown={onDown(id)}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
            >
              <circle cx={p.x} cy={p.y} r="70" fill="transparent" />
              <Peer x={p.x} y={p.y} />
              <text
                x={p.x}
                y={p.y - 66}
                fontSize="26"
                fontWeight="600"
                fill="var(--text)"
                textAnchor="middle"
                style={mono}
              >
                {id}
              </text>
              <Lock x={p.x + 50} y={p.y - 46} closed={list.length > 0} />
              <text x={p.x} y={p.y + 88} fontSize="20" fill="var(--muted)" textAnchor="middle" style={mono}>
                {list.length ? `lists ${list.join(", ")}` : "alone"}
              </text>
            </g>
          );
        })}

        {ping ? (
          <g
            key={ping.id}
            data-lan-ping=""
            transform={`translate(${ping.from.x} ${ping.from.y})`}
            style={
              {
                ["--dx" as string]: `${ping.to.x - ping.from.x}px`,
                ["--dy" as string]: `${ping.to.y - ping.from.y}px`,
              } as CSSProperties
            }
          >
            <circle className="lan-ping-body" r="10" fill={C} />
          </g>
        ) : null}

        {ls.length ? (
          <text
            x="480"
            y="584"
            fontSize="21"
            fill="var(--text)"
            textAnchor="middle"
            style={mono}
            data-pbkdf2=""
          >
            same passphrase → same key (PBKDF2) · no key exchange
          </text>
        ) : null}
      </svg>

      <div className="absolute top-2 right-2 flex flex-wrap items-center justify-end gap-1.5 font-mono text-[11px]">
        <button type="button" className="lan-btn" onClick={() => connect("B")}>
          Connect A and B
        </button>
        <button type="button" className="lan-btn" onClick={() => connect("D")}>
          Connect C and D
        </button>
        <button type="button" className="lan-btn" onClick={reset}>
          Reset
        </button>
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {describe(pos)}
      </p>
    </div>
  );
}
