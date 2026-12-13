export const BREAK_AFTER_MS = 150_000;
export const BREAK_KEY = "arcade:break";
export const BUSY_SCENES = new Set(["work", "contact", "ask", "hero"]);

export type BreakSignals = {
  path: string;
  visibleMs: number;
  scene: string | null;
  overlayOpen: boolean;
  typing: boolean;
  handled: boolean;
  playedThisVisit: boolean;
};

export const shouldOfferBreak = (s: BreakSignals) =>
  s.path === "/" &&
  !s.handled &&
  !s.playedThisVisit &&
  !s.overlayOpen &&
  !s.typing &&
  s.visibleMs >= BREAK_AFTER_MS &&
  !BUSY_SCENES.has(s.scene ?? "hero");
