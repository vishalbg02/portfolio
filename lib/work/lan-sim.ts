/**
 * The LanSymphony protocol, as a toy: four peers on a 960 × 600 canvas. Two peers are "on the same network" when they
 * are within RANGE of each other; then each lists the other (UDP broadcast on 9998), both derive the same Fernet key
 * from the shared passphrase (PBKDF2, no key exchange), and messages cross on TCP 9999. Pure, for the unit tests.
 */
export type PeerId = "A" | "B" | "C" | "D";
export type Pt = { x: number; y: number };
export type Layout = Record<PeerId, Pt>;

export const PEERS: PeerId[] = ["A", "B", "C", "D"];
export const RANGE = 260;
/** Room above for the port label and the buttons, below for each peer's list and the PBKDF2 line. */
export const BOUNDS = { minX: 70, maxX: 890, minY: 150, maxY: 470 };

/** Far apart: nobody is in range of anybody. */
export const START: Layout = {
  A: { x: 130, y: 170 },
  B: { x: 830, y: 170 },
  C: { x: 170, y: 470 },
  D: { x: 800, y: 470 },
};
/** Where "Connect A and B" and "Connect C and D" move B and D: next to their partner, out of the others' range. */
export const NEAR: Partial<Layout> = { B: { x: 340, y: 170 }, D: { x: 400, y: 470 } };
/** The final state (reduced motion starts here): A–B and C–D connected, nothing else. */
export const DONE: Layout = { ...START, ...NEAR } as Layout;

export const clampPt = (p: Pt): Pt => ({
  x: Math.round(Math.min(BOUNDS.maxX, Math.max(BOUNDS.minX, p.x))),
  y: Math.round(Math.min(BOUNDS.maxY, Math.max(BOUNDS.minY, p.y))),
});

/** Every pair within range, as [first, second] in A–D order. */
export function links(l: Layout): Array<[PeerId, PeerId]> {
  const out: Array<[PeerId, PeerId]> = [];
  PEERS.forEach((a, i) =>
    PEERS.slice(i + 1).forEach((b) => {
      if (Math.hypot(l[a].x - l[b].x, l[a].y - l[b].y) < RANGE) out.push([a, b]);
    }),
  );
  return out;
}

/** Whom each peer lists. */
export function sees(l: Layout): Record<PeerId, PeerId[]> {
  const out: Record<PeerId, PeerId[]> = { A: [], B: [], C: [], D: [] };
  for (const [a, b] of links(l)) {
    out[a].push(b);
    out[b].push(a);
  }
  return out;
}

const list = (xs: string[]) =>
  xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;

/** The polite status line. */
export function describe(l: Layout): string {
  const ls = links(l);
  if (ls.length === 0) return "No peers in range yet. Drag a peer near another, or use the buttons.";
  const pairs = list(ls.map(([a, b]) => `${a} and ${b}`));
  return `${pairs} found each other by UDP broadcast on port 9998. Same passphrase, same key, so their messages cross encrypted on TCP 9999 at once.`;
}
