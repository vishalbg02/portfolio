export type HudItem = { label: string; value: string };
export type GameResult = { score: number; lines: string[]; recorded?: boolean };
export type GameProps = {
  paused: boolean;
  calm: boolean;
  onHud: (hud: HudItem[]) => void;
  onOver: (result: GameResult) => void;
};
