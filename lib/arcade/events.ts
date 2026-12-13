import type { GameId } from "./games";

export const OPEN_ARCADE_EVENT = "app:arcade-open";
export const ARCADE_PROGRESS_EVENT = "app:arcade-progress";

export type OpenArcadeDetail = { game: GameId | null };

export function openArcade(game: GameId | null = null) {
  window.dispatchEvent(new CustomEvent<OpenArcadeDetail>(OPEN_ARCADE_EVENT, { detail: { game } }));
}
