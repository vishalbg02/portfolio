export const CURSOR_STYLES = ["standard", "minimal", "native"] as const;
export type CursorStyle = (typeof CURSOR_STYLES)[number];

const LEGACY: Record<string, CursorStyle> = { signature: "standard", classic: "native" };

export const parseCursorStyle = (raw: string | null | undefined): CursorStyle | null => {
  if (!raw) return null;
  if ((CURSOR_STYLES as readonly string[]).includes(raw)) return raw as CursorStyle;
  return LEGACY[raw] ?? null;
};

export const CURSOR_CONFIRM: Record<CursorStyle, string> = {
  standard: "Site cursor on.",
  minimal: "Minimal cursor on: just the dot.",
  native: "System cursor on: your own pointer is back.",
};

export const toggledCursorStyle = (from: CursorStyle): CursorStyle =>
  from === "native" ? "standard" : "native";
