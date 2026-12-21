export const CURSOR_SKINS = ["classic", "block", "hollow", "frame", "orbit"] as const;
export type CursorSkin = (typeof CURSOR_SKINS)[number];

export const SKIN_KEY = "cursor:skin";
export const SKIN_EVENT = "app:cursor-skin";

export const SKIN_NAMES: Record<CursorSkin, string> = {
  classic: "Classic",
  block: "Block",
  hollow: "Hollow",
  frame: "Frame",
  orbit: "Orbit",
};

export const parseSkin = (raw: string | null | undefined): CursorSkin =>
  (CURSOR_SKINS as readonly string[]).includes(raw ?? "") ? (raw as CursorSkin) : "classic";

const storage = () => {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
};

export const readSkin = (): CursorSkin => parseSkin(storage()?.getItem(SKIN_KEY));

export function applySkin(skin: CursorSkin) {
  if (skin === "classic") delete document.documentElement.dataset.cursorSkin;
  else document.documentElement.dataset.cursorSkin = skin;
}

export function setSkin(skin: CursorSkin) {
  try {
    storage()?.setItem(SKIN_KEY, skin);
  } catch {
    return applySkin(skin);
  }
  applySkin(skin);
  window.dispatchEvent(new CustomEvent(SKIN_EVENT, { detail: { skin } }));
}

export function subscribeSkin(cb: () => void) {
  window.addEventListener(SKIN_EVENT, cb);
  return () => window.removeEventListener(SKIN_EVENT, cb);
}
