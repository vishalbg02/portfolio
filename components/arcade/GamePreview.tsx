import type { GameId } from "@/lib/arcade/games";

const frame = "block h-32 w-full sm:h-36";

function Typing() {
  return (
    <svg viewBox="0 0 160 90" className={frame} aria-hidden="true">
      <rect x="14" y="22" width="132" height="46" rx="4" className="ap-panel" />
      <text x="24" y="42" className="ap-mono ap-muted">
        $
      </text>
      <g className="ap-type">
        <text x="34" y="42" className="ap-mono ap-ink">
          git push origin main
        </text>
      </g>
      <rect x="34" y="50" width="6" height="2" className="ap-caret ap-fill-accent" />
      <text x="24" y="60" className="ap-mono ap-muted ap-small">
        52 wpm · 98% · streak 4
      </text>
    </svg>
  );
}

function Squash() {
  return (
    <svg viewBox="0 0 160 90" className={frame} aria-hidden="true">
      <rect x="10" y="8" width="140" height="10" rx="2" className="ap-panel" />
      {[0, 1, 2, 3, 4].map((l) => (
        <line key={l} x1={24 + l * 28} y1="22" x2={24 + l * 28} y2="74" className="ap-lane" />
      ))}
      <g className="ap-crawl ap-d1">
        <circle cx="52" cy="26" r="5" className="ap-fill-danger" />
      </g>
      <g className="ap-crawl ap-d2">
        <circle cx="108" cy="26" r="5" className="ap-fill-warning" />
      </g>
      <g className="ap-crawl ap-d3">
        <circle cx="80" cy="26" r="5" className="ap-fill-accent" />
        <path d="M77.5 26l2 2 3-4" className="ap-check" />
      </g>
      <rect x="10" y="76" width="140" height="6" rx="1" className="ap-prod" />
    </svg>
  );
}

function Runner() {
  return (
    <svg viewBox="0 0 160 90" className={frame} aria-hidden="true">
      <line x1="8" y1="70" x2="152" y2="70" className="ap-lane" />
      <g className="ap-scroll">
        <rect x="96" y="56" width="10" height="14" className="ap-block" />
        <rect x="150" y="34" width="16" height="7" rx="2" className="ap-null" />
        <circle cx="200" cy="40" r="4" className="ap-fill-accent" />
      </g>
      <g className="ap-hop">
        <path d="M30 56h12l6 5-6 5H30z" className="ap-fill-ink" />
      </g>
    </svg>
  );
}

function Snake() {
  return (
    <svg viewBox="0 0 160 90" className={frame} aria-hidden="true">
      <path d="M20 66H64V38H104V24H136" className="ap-branch" pathLength="1" />
      {[
        [20, 66],
        [42, 66],
        [64, 66],
        [64, 38],
        [84, 38],
        [104, 38],
        [104, 24],
      ].map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r="3.2"
          className="ap-commit"
          style={{ animationDelay: `${i * 0.35}s` }}
        />
      ))}
      <rect x="120" y="54" width="10" height="10" className="ap-block" />
      <circle cx="136" cy="24" r="4.2" className="ap-head" />
    </svg>
  );
}

function Packet() {
  const nodes: Array<[number, number, string]> = [
    [22, 45, "src"],
    [62, 22, ""],
    [62, 68, "flaky"],
    [102, 45, ""],
    [138, 45, "dst"],
  ];
  return (
    <svg viewBox="0 0 160 90" className={frame} aria-hidden="true">
      <path d="M22 45L62 22L102 45L138 45" className="ap-cable" />
      <path d="M22 45L62 68L102 45" className="ap-dash" />
      {nodes.map(([x, y, kind]) => (
        <circle
          key={`${x}-${y}`}
          cx={x}
          cy={y}
          r="6"
          className={kind === "src" ? "ap-fill-accent" : kind === "flaky" ? "ap-flaky" : "ap-node"}
        />
      ))}
      <circle cx="138" cy="45" r="9" className="ap-ring" />
      <circle cx="22" cy="45" r="3" className="ap-packet ap-fill-ink" />
    </svg>
  );
}

const PREVIEWS: Record<GameId, () => React.ReactElement> = {
  typing: Typing,
  squash: Squash,
  runner: Runner,
  snake: Snake,
  packet: Packet,
};

export function GamePreview({ id }: { id: GameId }) {
  const View = PREVIEWS[id];
  return (
    <div className="arcade-preview overflow-hidden rounded-sm border border-border bg-bg" data-preview={id}>
      <View />
    </div>
  );
}
