import { GAMES, formatScore, type GameId } from "./games";

export type ScoreContext = { score: number; best: number; isBest: boolean; plays: number };

export function gridLine(id: GameId, c: ScoreContext): string {
  const g = GAMES[id];
  const shown = formatScore(id, c.score);
  if (c.score === 0) return "Zero is a valid warm-up. Nobody saw that. Go again.";
  if (c.isBest && c.plays > 1) return `${shown}, a new personal best. I'd put that in the changelog.`;
  if (c.score >= g.par * 2) return `${shown}. That's twice par. Are you sure you're not on the team already?`;
  if (c.score >= g.par) return `${shown}, over par (${g.parLabel}). Clean deploy.`;
  if (c.score >= g.par / 2) return `${shown}. Halfway to par (${g.parLabel}). One more run.`;
  if (c.best > c.score) return `${shown}. Your best is still ${formatScore(id, c.best)}, so we know you can.`;
  return `${shown}. Par is ${g.parLabel}. Every pipeline starts somewhere.`;
}
