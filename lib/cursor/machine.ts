export const CURSOR_KINDS = ["link", "button", "text", "drag", "play", "copy", "aim"] as const;
export type CursorKind = (typeof CURSOR_KINDS)[number];

export type CursorMode =
  | "hidden"
  | "native"
  | "default"
  | "link"
  | "button"
  | "text"
  | "drag"
  | "dragging"
  | "play"
  | "copy"
  | "aim"
  | "disabled"
  | "busy";

export const DEFAULT_LABELS: Partial<Record<CursorKind, string>> = {
  drag: "Drag",
  play: "Play",
  copy: "Copy",
};

export const FIELD =
  "input:not([type=button]):not([type=submit]):not([type=reset]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=file]), textarea, select, [contenteditable=''], [contenteditable='true']";
export const PRESSABLE =
  "a[href], button, [role=button], [role=tab], [role=option], [role=menuitem], [role=switch], [role=radio], summary, label, input[type=button], input[type=submit], input[type=reset], input[type=checkbox], input[type=radio], input[type=range]";
export const PROSE = "p, li, h1, h2, h3, h4, h5, blockquote, dd, dt, figcaption, pre, td, th";
export const TAGGED = "[data-cursor], [data-cursor-label], [data-cursor-hide], [data-cursor-magnetic]";

export type Over =
  | { kind: "none" }
  | { kind: "native"; why: "field" | "frame" | "hide" | "selection" }
  | { kind: "disabled"; el: Element }
  | { kind: "busy"; el: Element }
  | { kind: "text"; el: Element }
  | { kind: CursorKind; el: Element; label: string };

const kindOf = (value: string | undefined): CursorKind | null =>
  value && (CURSOR_KINDS as readonly string[]).includes(value) ? (value as CursorKind) : null;

const isDisabled = (el: Element) =>
  (el as HTMLButtonElement).disabled === true || el.getAttribute("aria-disabled") === "true";

export function classify(t: Element | null, selected?: (el: Element) => boolean): Over {
  if (!t) return { kind: "none" };
  if (t.tagName === "IFRAME") return { kind: "native", why: "frame" };
  if (t.closest("[data-cursor-hide]")) return { kind: "native", why: "hide" };
  if (t.closest(FIELD)) return { kind: "native", why: "field" };
  if (selected?.(t)) return { kind: "native", why: "selection" };
  const busy = t.closest("[aria-busy=true]");
  const tagged = t.closest<HTMLElement>(TAGGED);
  const pressable = t.closest(PRESSABLE);
  const nestedPressable = !!(pressable && tagged && tagged !== pressable && tagged.contains(pressable));
  const host = nestedPressable ? null : tagged;
  const el = pressable ?? host;
  if (el) {
    if (busy && busy.contains(el)) return { kind: "busy", el };
    if (isDisabled(el)) return { kind: "disabled", el };
    const named = kindOf(host?.dataset.cursor);
    const label = host?.dataset.cursorLabel ?? (named && DEFAULT_LABELS[named]) ?? "";
    if (named === "text") return { kind: "text", el };
    if (named) return { kind: named, el, label };
    return { kind: el.matches("a[href]") ? "link" : "button", el, label };
  }
  if (busy) return { kind: "busy", el: busy };
  const prose = t.closest(PROSE);
  if (prose) return { kind: "text", el: prose };
  return { kind: "none" };
}

export type MachineInput = { over: Over; pressed: boolean; inside: boolean };

export function modeFor({ over, pressed, inside }: MachineInput): CursorMode {
  if (!inside) return "hidden";
  switch (over.kind) {
    case "none":
      return "default";
    case "native":
      return "native";
    case "drag":
      return pressed ? "dragging" : "drag";
    default:
      return over.kind;
  }
}

export const FRAMES: ReadonlySet<CursorMode> = new Set(["button", "disabled"]);
export const LABELLED: ReadonlySet<CursorMode> = new Set([
  "link",
  "button",
  "drag",
  "dragging",
  "play",
  "copy",
]);

export const labelFor = (mode: CursorMode, over: Over, flash: string | null) => {
  if (flash) return flash;
  if (!LABELLED.has(mode) || !("label" in over)) return "";
  return over.label;
};
