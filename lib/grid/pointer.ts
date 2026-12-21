import { motionAllowed } from "@/lib/prefs";

export const GLIDE_MS = 720;
const SETTLE_MAX_MS = 6000;
const STILL_FRAMES = 6;
const LINGER_MS = 2600;
const EDGE = 16;

let node: HTMLDivElement | null = null;
let run = 0;
let lingering = 0;

const coarse = () => window.matchMedia("(pointer: coarse)").matches;

function ensure(): HTMLDivElement {
  if (node?.isConnected) return node;
  node = document.createElement("div");
  node.className = "grid-pointer";
  node.setAttribute("aria-hidden", "true");
  node.dataset.state = "hidden";
  node.innerHTML =
    '<span class="grid-pointer-ring"></span><svg class="grid-pointer-arrow" width="18" height="18" viewBox="0 0 18 18"><path d="M2 1.5 16.5 8 9.6 9.9 7.4 16.5z"/></svg><span class="grid-pointer-label">GRID</span>';
  document.body.appendChild(node);
  return node;
}

export function homePoint(): { x: number; y: number } {
  const faces = [...document.querySelectorAll<HTMLElement>("[data-grid-face-home]")];
  const face = faces.map((f) => f.getBoundingClientRect()).find((r) => r.width > 0 && r.bottom > 0);
  return face
    ? { x: face.left + face.width / 2, y: face.top + face.height / 2 }
    : { x: window.innerWidth - 64, y: window.innerHeight - 64 };
}

export function aimFor(
  rect: { left: number; top: number; width: number; height: number },
  view: { w: number; h: number; right: number },
): { x: number; y: number } {
  const x = rect.left + Math.min(28, rect.width / 2);
  const y = rect.top + Math.min(20, rect.height / 2);
  return {
    x: Math.round(Math.min(Math.max(x, EDGE), view.right - EDGE * 4)),
    y: Math.round(Math.min(Math.max(y, EDGE), view.h - EDGE * 3)),
  };
}

function settled(target: Element, token: number): Promise<boolean> {
  return new Promise((resolve) => {
    const started = performance.now();
    let last = Number.NaN;
    let still = 0;
    const tick = () => {
      if (token !== run) return resolve(false);
      const rect = target.getBoundingClientRect();
      const shown = rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight;
      still = shown && Math.abs(rect.top - last) < 2 ? still + 1 : 0;
      last = rect.top;
      if (still >= STILL_FRAMES) return resolve(true);
      if (performance.now() - started > SETTLE_MAX_MS) return resolve(shown);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

const place = (el: HTMLElement, p: { x: number; y: number }) => {
  el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
};

const viewRight = () => {
  const dock = getComputedStyle(document.documentElement).getPropertyValue("--grid-w");
  const docked = document.documentElement.dataset.gridDock === "open";
  return window.innerWidth - (docked ? parseFloat(dock) || 0 : 0);
};

export async function pointAt(target: Element, opts: { hold?: boolean } = {}): Promise<void> {
  const token = ++run;
  window.clearTimeout(lingering);
  const el = ensure();
  const glide = motionAllowed() && !coarse();
  if (!(await settled(target, token))) {
    if (token === run) hidePointer();
    return;
  }
  if (el.dataset.state === "hidden") {
    el.style.transition = "none";
    place(el, homePoint());
    void el.offsetWidth;
    el.style.transition = "";
  }
  el.dataset.glide = glide ? "on" : "off";
  el.dataset.state = "moving";
  void el.offsetWidth;
  place(
    el,
    aimFor(target.getBoundingClientRect(), {
      w: window.innerWidth,
      h: window.innerHeight,
      right: viewRight(),
    }),
  );
  window.setTimeout(
    () => {
      if (token !== run) return;
      el.dataset.state = "arrived";
      if (!opts.hold) lingering = window.setTimeout(() => token === run && hidePointer(), LINGER_MS);
    },
    glide ? GLIDE_MS : 0,
  );
}

export function hidePointer(): void {
  run++;
  window.clearTimeout(lingering);
  if (node) node.dataset.state = "hidden";
}
