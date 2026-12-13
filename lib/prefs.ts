export const PREFS_KEY = "prefs:v1";
export const PREFS_EVENT = "app:prefs";

export type Theme = "dark" | "day" | "ink";
export type Motion = "system" | "reduce" | "full";
export type Transparency = "system" | "reduce";
export type Contrast = "system" | "more";

export type Prefs = {
  theme: Theme;
  motion: Motion;
  transparency: Transparency;
  contrast: Contrast;
  tint: Toggle;
  season: Toggle;
};

export type Toggle = "on" | "off";

export const DEFAULT_PREFS: Prefs = {
  theme: "dark",
  motion: "system",
  transparency: "system",
  contrast: "system",
  tint: "on",
  season: "on",
};

const THEMES: readonly Theme[] = ["dark", "day", "ink"];
const MOTIONS: readonly Motion[] = ["system", "reduce", "full"];

export function parsePrefs(raw: string | null): Prefs {
  if (!raw) return { ...DEFAULT_PREFS };
  try {
    const v = JSON.parse(raw) as Partial<Record<keyof Prefs, unknown>>;
    return {
      theme: THEMES.includes(v.theme as Theme) ? (v.theme as Theme) : DEFAULT_PREFS.theme,
      motion: MOTIONS.includes(v.motion as Motion) ? (v.motion as Motion) : DEFAULT_PREFS.motion,
      transparency: v.transparency === "reduce" ? "reduce" : "system",
      contrast: v.contrast === "more" ? "more" : "system",
      tint: v.tint === "off" ? "off" : "on",
      season: v.season === "off" ? "off" : "on",
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

const store = () => {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
};

export const readPrefs = (): Prefs => parsePrefs(store()?.getItem(PREFS_KEY) ?? null);
export const prefsSnapshot = () => store()?.getItem(PREFS_KEY) ?? "";

export type DayPhase = "dawn" | "day" | "dusk" | "night";

export function dayPhase(hour: number): DayPhase {
  if (hour >= 5 && hour < 8) return "dawn";
  if (hour >= 8 && hour < 17) return "day";
  if (hour >= 17 && hour < 20) return "dusk";
  return "night";
}

export function applyPrefs(p: Prefs, root: HTMLElement = document.documentElement) {
  root.setAttribute("data-theme", p.theme);
  root.style.colorScheme = p.theme === "day" ? "light" : "dark";
  const set = (name: string, on: boolean, value: string) =>
    on ? root.setAttribute(name, value) : root.removeAttribute(name);
  set("data-motion", p.motion !== "system", p.motion);
  set("data-transparency", p.transparency === "reduce", "reduce");
  set("data-contrast", p.contrast === "more", "more");
  root.setAttribute("data-tod", dayPhase(new Date().getHours()));
  set("data-tint", p.tint === "off", "off");
  set("data-season", p.season !== "off" && isDecember(new Date()), "december");
}

export const isDecember = (d: Date) => d.getMonth() === 11;

export function savePrefs(next: Prefs) {
  try {
    store()?.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {}
  applyPrefs(next);
  window.dispatchEvent(new CustomEvent(PREFS_EVENT, { detail: next }));
}

export function subscribePrefs(cb: () => void) {
  window.addEventListener(PREFS_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(PREFS_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function motionAllowed(): boolean {
  if (typeof window === "undefined") return false;
  const m = document.documentElement.getAttribute("data-motion");
  if (m === "reduce") return false;
  if (m === "full") return true;
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export const PREFS_SCRIPT = `(function(){try{var d=document.documentElement,p={};try{p=JSON.parse(localStorage.getItem("${PREFS_KEY}")||"{}")||{}}catch(e){}var t=p.theme==="day"||p.theme==="ink"?p.theme:"dark";d.setAttribute("data-theme",t);if(t==="day")d.style.colorScheme="light";if(p.motion==="reduce"||p.motion==="full")d.setAttribute("data-motion",p.motion);if(p.transparency==="reduce")d.setAttribute("data-transparency","reduce");if(p.contrast==="more")d.setAttribute("data-contrast","more");var n=new Date(),h=n.getHours();d.setAttribute("data-tod",h>=5&&h<8?"dawn":h>=8&&h<17?"day":h>=17&&h<20?"dusk":"night");if(p.tint==="off")d.setAttribute("data-tint","off");if(p.season!=="off"&&n.getMonth()===11)d.setAttribute("data-season","december")}catch(e){}})();`;
