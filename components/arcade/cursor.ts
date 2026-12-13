import type { GameCursor } from "@/lib/arcade/games";

export const cursorProps = (pointer: GameCursor): Record<string, string> =>
  pointer.cursor === "text"
    ? { "data-cursor": "text" }
    : { "data-cursor": pointer.cursor, "data-cursor-label": pointer.label };
