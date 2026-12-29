const C = "var(--id-app-weft)";
const TURNS = [
  { y: 38, x: 28, who: "claude", line: 96 },
  { y: 84, x: 116, who: "codex", line: 112 },
  { y: 130, x: 28, who: "claude", line: 80 },
];

/** Two assistants taking turns on one thread. */
export function AppWeftSketch({ live = false }: { live?: boolean }) {
  return (
    <svg
      viewBox="0 0 320 200"
      role="img"
      aria-label="Sketch of Claude and Codex taking turns on one shared thread"
      className={`sketch ${live ? "sketch-live" : ""} h-auto w-full`}
    >
      <rect x="8" y="8" width="304" height="184" rx="8" fill="var(--bg)" stroke="var(--border)" />
      <path
        className="sk-aw-thread"
        d="M116 72 V78 H204 V84 M204 118 V124 H116 V130"
        fill="none"
        stroke={C}
        strokeWidth="2"
        strokeDasharray="4 4"
      />
      {TURNS.map((t) => (
        <g key={t.y}>
          <rect
            x={t.x}
            y={t.y}
            width="176"
            height="34"
            rx="5"
            fill="var(--surface)"
            stroke={t.who === "codex" ? C : "var(--border-2)"}
          />
          <text
            x={t.x + 12}
            y={t.y + 14}
            fontSize="10"
            fontFamily="var(--font-mono)"
            fontWeight="700"
            fill="var(--text)"
          >
            {t.who}
          </text>
          <rect x={t.x + 12} y={t.y + 21} width={t.line} height="4" rx="2" fill="var(--border-2)" />
        </g>
      ))}
    </svg>
  );
}
