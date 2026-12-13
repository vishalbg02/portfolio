const C = "var(--id-global-fire-harmonization)";
const CELLS: Array<[number, number, number]> = [
  [86, 92, 1],
  [94, 92, 0.55],
  [102, 92, 1],
  [94, 100, 1],
  [102, 100, 0.55],
  [110, 100, 1],
  [78, 100, 0.35],
  [102, 108, 0.35],
  [118, 108, 1],
  [70, 76, 0.35],
  [118, 84, 0.55],
];

export function FireSketch({ live = false }: { live?: boolean }) {
  return (
    <svg
      viewBox="0 0 320 200"
      role="img"
      aria-label="Sketch of fire cells on a globe, a verdict, and a raw record that steps up while the harmonized one stays level"
      className={`sketch ${live ? "sketch-live" : ""} h-auto w-full`}
    >
      <rect x="8" y="8" width="304" height="184" rx="8" fill="var(--bg)" stroke="var(--border)" />
      <circle cx="96" cy="84" r="54" fill="var(--surface)" stroke="var(--border-2)" />
      <g fill="none" stroke="var(--border-2)" strokeDasharray="3 4">
        <ellipse cx="96" cy="84" rx="22" ry="54" />
        <ellipse cx="96" cy="84" rx="54" ry="16" />
      </g>
      {CELLS.map(([x, y, o], i) => (
        <rect
          key={i}
          className="sk-gf-cell"
          x={x}
          y={y}
          width="7"
          height="7"
          rx="1"
          fill={C}
          fillOpacity={o}
          style={{ animationDelay: `${-i * 0.37}s` }}
        />
      ))}
      <rect x="176" y="34" width="112" height="22" rx="4" fill="none" stroke={C} strokeWidth="1.5" />
      <path d="M186 50 l5 -9 l5 9 z" fill={C} />
      <text x="202" y="49" fontSize="11" fontFamily="var(--font-mono)" fontWeight="700" fill="var(--text)">
        above
      </text>
      <text x="176" y="92" fontSize="30" fontFamily="var(--font-mono)" fontWeight="700" fill="var(--text)">
        265
      </text>
      <text x="236" y="92" fontSize="10" fontFamily="var(--font-mono)" fill="var(--muted)">
        % normal
      </text>
      <rect x="176" y="106" width="112" height="6" rx="3" fill="var(--surface-2)" />
      <rect x="196" y="106" width="40" height="6" rx="3" fill="var(--border-2)" />
      <circle cx="270" cy="109" r="4" fill={C} />
      <g stroke="var(--border-2)" strokeDasharray="2 3">
        <line x1="120" y1="146" x2="120" y2="180" />
        <line x1="208" y1="146" x2="208" y2="180" />
      </g>
      <path
        d="M24 176 H120 V164 H208 V152 H296"
        fill="none"
        stroke="var(--muted)"
        strokeWidth="1.5"
        strokeDasharray="4 3"
      />
      <path
        d="M24 170 L60 168 L96 171 L132 168 L168 170 L204 167 L240 170 L276 168 L296 169"
        fill="none"
        stroke={C}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <line className="sk-gf-scan" x1="24" y1="146" x2="24" y2="180" stroke="var(--text)" strokeWidth="1.5" />
    </svg>
  );
}
