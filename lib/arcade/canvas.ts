export type Palette = {
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  border2: string;
  text: string;
  muted: string;
  accent: string;
  accentDim: string;
  danger: string;
  warning: string;
};

const FALLBACK: Palette = {
  bg: "#0d1117",
  surface: "#151a21",
  surface2: "#1b2129",
  border: "#2d333b",
  border2: "#3b424b",
  text: "#e3e9ef",
  muted: "#8b949e",
  accent: "#45ad5c",
  accentDim: "#26683a",
  danger: "#d9625b",
  warning: "#c39233",
};

export function readPalette(): Palette {
  if (typeof window === "undefined") return FALLBACK;
  const css = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return {
    bg: read("--bg", FALLBACK.bg),
    surface: read("--surface", FALLBACK.surface),
    surface2: read("--surface-2", FALLBACK.surface2),
    border: read("--border", FALLBACK.border),
    border2: read("--border-2", FALLBACK.border2),
    text: read("--text", FALLBACK.text),
    muted: read("--muted", FALLBACK.muted),
    accent: read("--accent", FALLBACK.accent),
    accentDim: read("--accent-dim", FALLBACK.accentDim),
    danger: read("--danger", FALLBACK.danger),
    warning: read("--warning", FALLBACK.warning),
  };
}

export type View = { scale: number; dpr: number; cssWidth: number; cssHeight: number };

export function fitWorld(boxWidth: number, boxHeight: number, worldW: number, worldH: number) {
  const scale = Math.max(0.1, Math.min(boxWidth / worldW, boxHeight / worldH));
  return { scale, cssWidth: Math.round(worldW * scale), cssHeight: Math.round(worldH * scale) };
}

export function sizeCanvas(
  canvas: HTMLCanvasElement,
  boxWidth: number,
  boxHeight: number,
  worldW: number,
  worldH: number,
): View {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const { scale, cssWidth, cssHeight } = fitWorld(boxWidth, boxHeight, worldW, worldH);
  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${cssHeight}px`;
  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssHeight * dpr);
  canvas.getContext("2d")?.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  return { scale, dpr, cssWidth, cssHeight };
}

export function toWorld(
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number,
  worldW: number,
  worldH: number,
) {
  const r = canvas.getBoundingClientRect();
  return { x: ((clientX - r.left) / r.width) * worldW, y: ((clientY - r.top) / r.height) * worldH };
}
