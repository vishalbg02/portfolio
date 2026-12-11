/**
 * The signature cursor's decisions, kept pure so they can be tested: what the pointer is over, and where the four
 * bracket corners go. See docs/CURSOR.md.
 */
export const CURSOR_LABELS = ["open", "play", "drag", "copy", "ask"] as const;
export type CursorLabel = (typeof CURSOR_LABELS)[number];
export const isLabel = (v: string | undefined | null): v is CursorLabel =>
  CURSOR_LABELS.includes(v as CursorLabel);

/** Where the system cursor stays: typing (the I-beam) and choosing. */
export const FIELD =
  "input:not([type=button]):not([type=submit]):not([type=reset]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=file]), textarea, select, [contenteditable=''], [contenteditable='true']";
/** What the brackets frame. */
export const TARGET =
  "a[href], button:not(:disabled), [role=button], [role=tab], [role=option], [role=menuitem], summary, label, [data-cursor]";
/** Reading text: the cursor becomes a caret the height of the line. */
export const PROSE = "p, li, h1, h2, h3, h4, blockquote, dd, figcaption, pre, td";

export type Over =
  | { kind: "none" }
  | { kind: "field" }
  | { kind: "frame" }
  | { kind: "target"; el: Element; label: CursorLabel | null }
  | { kind: "prose"; el: Element };

export function classify(t: Element | null): Over {
  if (!t) return { kind: "none" };
  if (t.tagName === "IFRAME") return { kind: "frame" };
  if (t.closest(FIELD)) return { kind: "field" };
  const el = t.closest(TARGET);
  if (el) {
    const tagged = t.closest<HTMLElement>("[data-cursor]");
    return {
      kind: "target",
      el,
      label: tagged && isLabel(tagged.dataset.cursor) ? tagged.dataset.cursor : null,
    };
  }
  const prose = t.closest(PROSE);
  if (prose) return { kind: "prose", el: prose };
  return { kind: "none" };
}

/** The size of one bracket corner, px. */
export const CORNER = 6;
/** Brackets sit this far outside the target. */
export const PAD = 4;

type Rect = { left: number; top: number; right: number; bottom: number };
export type Corners = [[number, number], [number, number], [number, number], [number, number]];

/** Top-left positions of the 4 corners (TL, TR, BL, BR) framing `r` with `pad` around it. */
export function corners(r: Rect, pad = PAD): Corners {
  const l = r.left - pad;
  const t = r.top - pad;
  const rr = r.right + pad - CORNER;
  const b = r.bottom + pad - CORNER;
  return [
    [l, t],
    [rr, t],
    [l, b],
    [rr, b],
  ];
}

/** At rest the corners make a 16 px outline around the pointer. */
export const restCorners = (x: number, y: number): Corners =>
  corners({ left: x - 4, top: y - 4, right: x + 4, bottom: y + 4 });

/** A target this big (a whole card or scene) keeps the small cursor: brackets round it would say nothing. */
export const tooBig = (r: { width: number; height: number }, vw: number, vh: number) =>
  r.width * r.height > 0.35 * vw * vh || r.width > 0.9 * vw;

/** Snaps a coordinate to the 4 px grid the site is drawn on. */
export const snap = (n: number) => Math.round(n / 4) * 4;
