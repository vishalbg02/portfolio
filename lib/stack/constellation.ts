export type Pt = { x: number; y: number };

export type Body = { id: string; w: number; h: number; heavy: boolean; links: string[] };

export type Layout = Record<string, Pt>;

const PAD = 8;
const SKILL_CHAR = 7.2;
const NODE_CHAR = 7.8;

export const skillSize = (name: string) => ({ w: Math.round(name.length * SKILL_CHAR + 30), h: 26 });
export const nodeSize = (name: string, sub: string) => ({
  w: Math.round(Math.max(name.length * NODE_CHAR, sub.length * SKILL_CHAR) + 46),
  h: 44,
});

export function canvasHeight(width: number): number {
  return Math.round(Math.min(700, Math.max(580, width * 0.58)));
}

function seed(bodies: Body[], width: number, height: number): Layout {
  const cx = width / 2;
  const cy = height / 2;
  const heavy = bodies.filter((b) => b.heavy);
  const at: Layout = {};
  heavy.forEach((b, i) => {
    const a = (i / heavy.length) * Math.PI * 2 - Math.PI / 2;
    at[b.id] = { x: cx + Math.cos(a) * width * 0.26, y: cy + Math.sin(a) * height * 0.28 };
  });
  let loose = 0;
  bodies.forEach((b, i) => {
    if (b.heavy) return;
    const golden = i * 2.399963;
    if (b.links.length) {
      const anchors = b.links.map((id) => at[id]).filter((p): p is Pt => Boolean(p));
      const mx = anchors.reduce((s, p) => s + p.x, 0) / anchors.length;
      const my = anchors.reduce((s, p) => s + p.y, 0) / anchors.length;
      at[b.id] = { x: mx + Math.cos(golden) * 40, y: my + Math.sin(golden) * 30 };
    } else {
      const a = (loose++ / 15) * Math.PI * 2 + 0.3;
      at[b.id] = { x: cx + Math.cos(a) * width * 0.42, y: cy + Math.sin(a) * height * 0.4 };
    }
  });
  return at;
}

function separate(bodies: Body[], at: Layout) {
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i]!;
      const b = bodies[j]!;
      const pa = at[a.id]!;
      const pb = at[b.id]!;
      const ox = (a.w + b.w) / 2 + PAD - Math.abs(pa.x - pb.x);
      const oy = (a.h + b.h) / 2 + PAD - Math.abs(pa.y - pb.y);
      if (ox <= 0 || oy <= 0) continue;
      const wa = a.heavy === b.heavy ? 0.5 : a.heavy ? 0.15 : 0.85;
      const wb = 1 - wa;
      if (ox < oy) {
        const s = pa.x < pb.x || (pa.x === pb.x && i < j) ? -1 : 1;
        pa.x += s * ox * wa;
        pb.x -= s * ox * wb;
      } else {
        const s = pa.y < pb.y || (pa.y === pb.y && i < j) ? -1 : 1;
        pa.y += s * oy * wa;
        pb.y -= s * oy * wb;
      }
    }
  }
}

function contain(bodies: Body[], at: Layout, width: number, height: number) {
  for (const b of bodies) {
    const p = at[b.id]!;
    p.x = Math.min(width - b.w / 2 - PAD, Math.max(b.w / 2 + PAD, p.x));
    p.y = Math.min(height - b.h / 2 - PAD, Math.max(b.h / 2 + PAD, p.y));
  }
}

export function overlaps(bodies: Body[], at: Layout): number {
  let n = 0;
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i]!;
      const b = bodies[j]!;
      const pa = at[a.id]!;
      const pb = at[b.id]!;
      if (Math.abs(pa.x - pb.x) < (a.w + b.w) / 2 - 0.5 && Math.abs(pa.y - pb.y) < (a.h + b.h) / 2 - 0.5) n++;
    }
  }
  return n;
}

/** A label wedged between two others bounces forever along one axis: step it out along the other one. */
function unstick(bodies: Body[], at: Layout) {
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i]!;
      const b = bodies[j]!;
      const pa = at[a.id]!;
      const pb = at[b.id]!;
      const ox = (a.w + b.w) / 2 - Math.abs(pa.x - pb.x);
      const oy = (a.h + b.h) / 2 - Math.abs(pa.y - pb.y);
      if (ox <= 0.5 || oy <= 0.5) continue;
      const [move, stay] = a.heavy ? [pb, pa] : [pa, pb];
      if (ox < oy) move.y += (move.y < stay.y ? -1 : 1) * (oy + PAD);
      else move.x += (move.x < stay.x ? -1 : 1) * (ox + PAD);
    }
  }
}

export function settle(bodies: Body[], width: number, height: number, rounds = 240): Layout {
  const at = seed(bodies, width, height);
  const home: Layout = Object.fromEntries(Object.entries(at).map(([id, p]) => [id, { ...p }]));
  const byId = new Map(bodies.map((b) => [b.id, b]));
  const rest = Math.min(width, height) * 0.2;
  for (let r = 0; r < rounds; r++) {
    const heat = 1 - r / rounds;
    const step = 0.12 * heat + 0.02;
    const move: Record<string, Pt> = Object.fromEntries(bodies.map((b) => [b.id, { x: 0, y: 0 }]));
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i]!;
        const b = bodies[j]!;
        const dx = at[a.id]!.x - at[b.id]!.x;
        const dy = at[a.id]!.y - at[b.id]!.y;
        const d2 = Math.max(400, dx * dx + dy * dy);
        const f = 9000 / d2;
        const d = Math.sqrt(d2);
        move[a.id]!.x += (dx / d) * f;
        move[a.id]!.y += (dy / d) * f;
        move[b.id]!.x -= (dx / d) * f;
        move[b.id]!.y -= (dy / d) * f;
      }
    }
    for (const b of bodies) {
      for (const id of b.links) {
        const other = byId.get(id);
        if (!other) continue;
        const dx = at[id]!.x - at[b.id]!.x;
        const dy = at[id]!.y - at[b.id]!.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        const f = (d - rest) * 0.08;
        move[b.id]!.x += (dx / d) * f;
        move[b.id]!.y += (dy / d) * f;
        move[id]!.x -= (dx / d) * f * 0.08;
        move[id]!.y -= (dy / d) * f * 0.08;
      }
    }
    for (const b of bodies) {
      const p = at[b.id]!;
      const m = move[b.id]!;
      if (b.heavy || !b.links.length) {
        const anchor = b.heavy ? 0.5 : 0.03;
        m.x += (home[b.id]!.x - p.x) * anchor;
        m.y += (home[b.id]!.y - p.y) * anchor;
      } else {
        m.x += (width / 2 - p.x) * 0.02;
        m.y += (height / 2 - p.y) * 0.032;
      }
      const mass = b.heavy ? 3 : 1;
      p.x += (m.x / mass) * step * 8;
      p.y += (m.y / mass) * step * 8;
    }
    separate(bodies, at);
    contain(bodies, at, width, height);
  }
  for (let k = 0; k < 600 && overlaps(bodies, at) > 0; k++) {
    separate(bodies, at);
    contain(bodies, at, width, height);
    if (k % 30 === 29) unstick(bodies, at);
  }
  for (const p of Object.values(at)) {
    p.x = Math.round(p.x * 10) / 10;
    p.y = Math.round(p.y * 10) / 10;
  }
  return at;
}
