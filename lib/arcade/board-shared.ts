import { z } from "zod";
import { GAMES, GAME_IDS, type GameId } from "./games";
import { NICK_MAX } from "./nickname";

export const BOARD_SIZE = 10;
export const BOARD_GAMES = GAME_IDS.filter((id) => GAMES[id].board);
export const MIN_PLAY_MS = 3_000;

export const SubmitBody = z.object({
  game: z.enum(GAME_IDS),
  score: z.number().int().positive(),
  ms: z.number().int().min(0).max(3_600_000),
  nick: z.string().max(NICK_MAX * 2),
});
export type Submit = z.infer<typeof SubmitBody>;

export type BoardEntry = { nick: string; score: number };
export type BoardResponse = { enabled: boolean; entries: BoardEntry[] };

export function plausible(game: GameId, score: number, ms: number): boolean {
  const g = GAMES[game];
  if (!g.board || score > g.maxScore || ms < MIN_PLAY_MS) return false;
  if (g.maxRate > 0 && score > g.maxRate * ms + g.par) return false;
  return true;
}
