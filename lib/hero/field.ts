import type { PixelGrid } from "@/lib/portrait/grid";

export type Rect = { x: number; y: number; w: number; h: number };
export type Pointer = { x: number; y: number; active: boolean };
export type Mode = "ambient" | "portrait";

export type Field = {
  n: number;
  x: Float32Array;
  y: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  hx: Float32Array;
  hy: Float32Array;
  fx: Float32Array;
  fy: Float32Array;
  tx: Float32Array;
  ty: Float32Array;
  ts: Float32Array;
  level: Uint8Array;
  delay: Float32Array;
  glow: Float32Array;
  target: Int32Array;
  assigned: number;
  cell: number;
  mode: Mode;
  since: number;
};

export const FIELD_LIMITS = { desktop: 1700, phone: 1150 } as const;
export const ASSEMBLE_MS = 1200;
export const RELEASE_MS = 900;
const REPEL_R = 130;
const REPEL_F = 2600;
const SPRING = 0.045;
const DAMP = 0.86;

export const hash = (i: number) => {
  let x = (i + 1) * 2654435761;
  x ^= x >>> 15;
  x = Math.imul(x, 2246822519);
  x ^= x >>> 13;
  return (x >>> 0) / 4294967296;
};

export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function makeField(width: number, height: number, spacing: number, cap: number): Field {
  const cols = Math.max(1, Math.floor(width / spacing));
  const rows = Math.max(1, Math.floor(height / spacing));
  const total = cols * rows;
  const n = Math.min(cap, total);
  const stride = total / n;
  const f: Field = {
    n,
    x: new Float32Array(n),
    y: new Float32Array(n),
    vx: new Float32Array(n),
    vy: new Float32Array(n),
    hx: new Float32Array(n),
    hy: new Float32Array(n),
    fx: new Float32Array(n),
    fy: new Float32Array(n),
    tx: new Float32Array(n),
    ty: new Float32Array(n),
    ts: new Float32Array(n),
    level: new Uint8Array(n),
    delay: new Float32Array(n),
    glow: new Float32Array(n),
    target: new Int32Array(n).fill(-1),
    assigned: 0,
    cell: 0,
    mode: "ambient",
    since: 0,
  };
  const ox = (width - (cols - 1) * spacing) / 2;
  const oy = (height - (rows - 1) * spacing) / 2;
  for (let i = 0; i < n; i++) {
    const k = Math.floor(i * stride);
    const c = k % cols;
    const r = Math.floor(k / cols);
    const jx = (hash(k) - 0.5) * spacing * 0.35;
    const jy = (hash(k + 7919) - 0.5) * spacing * 0.35;
    f.hx[i] = f.x[i] = ox + c * spacing + jx;
    f.hy[i] = f.y[i] = oy + r * spacing + jy;
    f.level[i] = hash(k + 31) < 0.12 ? 2 : hash(k + 47) < 0.4 ? 1 : 0;
  }
  return f;
}

export type Target = { x: number; y: number; level: number };

export function portraitTargets(grid: PixelGrid, frame: Rect): { cell: number; targets: Target[] } {
  const cell = Math.min(frame.w / grid.cols, frame.h / grid.rows);
  const ox = frame.x + (frame.w - cell * grid.cols) / 2;
  const oy = frame.y + (frame.h - cell * grid.rows) / 2;
  const targets: Target[] = [];
  for (let r = 0; r < grid.rows; r++) {
    for (let c = 0; c < grid.cols; c++) {
      const level = grid.cells[r * grid.cols + c]!;
      if (level > 0) targets.push({ x: ox + c * cell, y: oy + r * cell, level });
    }
  }
  return { cell, targets };
}

export function assign(f: Field, targets: Target[], cell: number, frame: Rect) {
  const cx = frame.x + frame.w / 2;
  const cy = frame.y + frame.h / 2;
  const order = Array.from({ length: f.n }, (_, i) => i).sort(
    (a, b) => Math.hypot(f.hx[a]! - cx, f.hy[a]! - cy) - Math.hypot(f.hx[b]! - cx, f.hy[b]! - cy),
  );
  f.target.fill(-1);
  const count = Math.min(targets.length, f.n);
  const step = targets.length / count;
  let far = 1;
  for (let k = 0; k < count; k++) {
    const i = order[k]!;
    const t = targets[Math.floor(k * step)]!;
    f.target[i] = Math.floor(k * step);
    f.tx[i] = t.x;
    f.ty[i] = t.y;
    f.ts[i] = t.level;
    far = Math.max(far, Math.hypot(f.hx[i]! - cx, f.hy[i]! - cy));
  }
  for (let k = 0; k < count; k++) {
    const i = order[k]!;
    const d = Math.hypot(f.hx[i]! - cx, f.hy[i]! - cy) / far;
    f.delay[i] = d * 0.45 + hash(i + 101) * 0.12;
  }
  f.assigned = count;
  f.cell = cell;
}

export function setMode(f: Field, mode: Mode, now: number) {
  if (f.mode === mode) return;
  f.mode = mode;
  f.since = now;
  for (let i = 0; i < f.n; i++) {
    f.fx[i] = f.x[i]!;
    f.fy[i] = f.y[i]!;
  }
}

export function progressOf(f: Field, i: number, now: number) {
  const dur = f.mode === "portrait" ? ASSEMBLE_MS : RELEASE_MS;
  const span = 1 - 0.57;
  const local = ((now - f.since) / dur - f.delay[i]! * (f.mode === "portrait" ? 1 : 0.4)) / span;
  return Math.min(1, Math.max(0, local));
}

export function step(f: Field, now: number, p: Pointer, dt: number) {
  const k = Math.min(2, dt / 16.67);
  for (let i = 0; i < f.n; i++) {
    const assigned = f.target[i]! >= 0;
    let ax = 0;
    let ay = 0;
    if (p.active) {
      const dx = f.x[i]! - p.x;
      const dy = f.y[i]! - p.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < REPEL_R * REPEL_R && d2 > 0.01) {
        const d = Math.sqrt(d2);
        const s = (1 - d / REPEL_R) ** 2;
        const force = (REPEL_F * s) / (d + 30);
        ax += (dx / d) * force * (f.mode === "portrait" && assigned ? 0.35 : 1);
        ay += (dy / d) * force * (f.mode === "portrait" && assigned ? 0.35 : 1);
        f.glow[i] = Math.max(f.glow[i]!, s);
      }
    }
    f.glow[i] = f.glow[i]! * Math.pow(0.94, k);

    if (assigned && (f.mode === "portrait" || progressOf(f, i, now) < 1)) {
      const t = easeInOut(progressOf(f, i, now));
      const gx = f.mode === "portrait" ? f.tx[i]! : f.hx[i]!;
      const gy = f.mode === "portrait" ? f.ty[i]! : f.hy[i]!;
      const bx = f.fx[i]! + (gx - f.fx[i]!) * t;
      const by = f.fy[i]! + (gy - f.fy[i]!) * t;
      f.vx[i] = (f.vx[i]! + ax * 0.002 * k) * DAMP;
      f.vy[i] = (f.vy[i]! + ay * 0.002 * k) * DAMP;
      f.x[i] = bx + f.vx[i]! * 6;
      f.y[i] = by + f.vy[i]! * 6;
      continue;
    }
    ax += (f.hx[i]! - f.x[i]!) * SPRING * 60;
    ay += (f.hy[i]! - f.y[i]!) * SPRING * 60;
    f.vx[i] = (f.vx[i]! + ax * 0.0016 * k) * Math.pow(DAMP, k);
    f.vy[i] = (f.vy[i]! + ay * 0.0016 * k) * Math.pow(DAMP, k);
    f.x[i] = f.x[i]! + f.vx[i]! * k;
    f.y[i] = f.y[i]! + f.vy[i]! * k;
  }
}

export function settled(f: Field, now: number) {
  for (let i = 0; i < f.n; i++) if (f.target[i]! >= 0 && progressOf(f, i, now) < 1) return false;
  return true;
}
