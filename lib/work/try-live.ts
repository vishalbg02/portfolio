/**
 * "Try it live": the real site in a sized window of its own, for a site that cannot be framed (Golden Verdict sends
 * `X-Frame-Options: DENY` and `frame-ancestors 'none'`). No proxy, no mirror, no header stripping: the visitor's own
 * browser opens the real site. On a touch screen a window cannot be sized, so it is a plain new tab.
 *
 * Kept tiny and loaded with the page: a pop-up must open inside the click itself, so this cannot wait for a chunk.
 */
export type TrySize = "phone" | "desktop";
export const TRY_SIZES: Record<TrySize, { width: number; height: number }> = {
  phone: { width: 420, height: 860 },
  desktop: { width: 1280, height: 800 },
};
/** One window for every "Try it live": a second click reuses it. */
export const TRY_WINDOW = "gv-live";

type Box = { left: number; top: number; width: number; height: number };

/** `window.open` features for a window of `size`, centred on the opener's window and kept on its screen. */
export function tryFeatures(size: TrySize, opener: Box, screen: Box): string {
  const { width, height } = TRY_SIZES[size];
  const w = Math.min(width, screen.width);
  const h = Math.min(height, screen.height);
  const clamp = (v: number, lo: number, hi: number) =>
    Math.round(Math.min(Math.max(v, lo), Math.max(lo, hi)));
  const left = clamp(opener.left + (opener.width - w) / 2, screen.left, screen.left + screen.width - w);
  const top = clamp(opener.top + (opener.height - h) / 2, screen.top, screen.top + screen.height - h);
  return `popup,noopener,width=${w},height=${h},left=${left},top=${top}`;
}

/** Opens the real site: a sized pop-up on a mouse or pen, a new tab on a touch screen. Call it from the click. */
export function openTryLive(url: string, size: TrySize): void {
  if (window.matchMedia("(pointer: coarse)").matches) {
    window.open(url, "_blank", "noopener");
    return;
  }
  const s = window.screen as Screen & { availLeft?: number; availTop?: number };
  window.open(
    url,
    TRY_WINDOW,
    tryFeatures(
      size,
      { left: window.screenX, top: window.screenY, width: window.outerWidth, height: window.outerHeight },
      { left: s.availLeft ?? 0, top: s.availTop ?? 0, width: s.availWidth, height: s.availHeight },
    ),
  );
}

/**
 * Handles a click inside a `TryLive` group (components/work/TryLive.tsx): the Phone · Desktop toggle, or the button.
 * Returns true when the click was one of them. The caller (the Work showcase, LiveSite) delegates its clicks here.
 */
export function onTryLiveClick(
  target: EventTarget | null,
  track?: (project: string, size: TrySize) => void,
): boolean {
  if (!(target instanceof Element)) return false;
  const group = target.closest<HTMLElement>("[data-try-live-group]");
  if (!group) return false;
  const pick = target.closest<HTMLElement>("[data-try-size]");
  if (pick) {
    group.querySelectorAll<HTMLElement>("[data-try-size]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b === pick));
    });
    return true;
  }
  const go = target.closest<HTMLElement>("[data-try-live]");
  if (!go) return false;
  const size = (group.querySelector<HTMLElement>('[data-try-size][aria-pressed="true"]')?.dataset.trySize ??
    "phone") as TrySize;
  openTryLive(go.dataset.tryLive!, size);
  track?.(group.dataset.tryLiveGroup ?? "", size);
  return true;
}
