import portrait from "@/generated/portrait.json";
import { decodeGrid, levelAt } from "@/lib/portrait/grid";

const grid = decodeGrid(portrait.grids.s20);

/** One path per level, each row's runs merged into one rectangle (like PixelText), so the SVG stays tiny. */
const paths = [0, 1, 2, 3, 4].map((level) => {
  let d = "";
  for (let r = 0; r < grid.rows; r++)
    for (let c = 0; c < grid.cols;) {
      if (levelAt(grid, c, r) !== level) {
        c++;
        continue;
      }
      let n = 1;
      while (c + n < grid.cols && levelAt(grid, c + n, r) === level) n++;
      d += `M${c} ${r}h${n}v1h-${n}z`;
      c += n;
    }
  return d;
});

/**
 * Vishal's head as 20 × 20 contribution squares (docs/PORTRAIT.md), for small places like the Contact section's
 * "Message Vishal". Server-rendered SVG: no JavaScript, and the portrait data never reaches the browser bundle.
 */
export function PixelAvatar({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <svg
      role="img"
      aria-label="Vishal B G"
      width={size}
      height={size}
      viewBox={`0 0 ${grid.cols} ${grid.rows}`}
      shapeRendering="crispEdges"
      className={className}
    >
      {paths.map((d, level) => (d ? <path key={level} d={d} fill={`var(--grid-${level})`} /> : null))}
    </svg>
  );
}
