export type NodeState = "ok" | "unstable" | "down";
export type PacketNode = { id: string; x: number; y: number; state: NodeState };
export type Level = {
  n: number;
  title: string;
  tip: string;
  nodes: PacketNode[];
  links: Array<[string, string]>;
  src: string;
  dst: string;
  budget: number;
};

export const MAX_LINK = 2.5;

const ok = (id: string, x: number, y: number): PacketNode => ({ id, x, y, state: "ok" });
const flaky = (id: string, x: number, y: number): PacketNode => ({ id, x, y, state: "unstable" });
const down = (id: string, x: number, y: number): PacketNode => ({ id, x, y, state: "down" });
const pairs = (spec: string): Array<[string, string]> =>
  spec.split(" ").map((p) => [p[0]!, p[1]!] as [string, string]);

export const LEVELS: Level[] = [
  {
    n: 1,
    title: "Hello, peer",
    tip: "Tap each dashed line to lay a cable from the source ● to the destination ◎, then press Send.",
    nodes: [ok("A", 1, 2), ok("B", 3, 2), ok("C", 5, 2)],
    links: pairs("AB BC"),
    src: "A",
    dst: "C",
    budget: 2,
  },
  {
    n: 2,
    title: "Two ways round",
    tip: "Any route that arrives works. Fewer cables earn more stars.",
    nodes: [ok("A", 0, 2), ok("B", 2, 1), ok("C", 2, 3), ok("D", 4, 1), ok("E", 4, 3), ok("F", 6, 2)],
    links: pairs("AB AC BD CE DF EF BC DE"),
    src: "A",
    dst: "F",
    budget: 4,
  },
  {
    n: 3,
    title: "Short on cable",
    tip: "Only three cables. The long way round won't fit.",
    nodes: [
      ok("A", 0, 2),
      ok("B", 1, 0),
      ok("C", 3, 0),
      ok("D", 5, 0),
      ok("E", 6, 2),
      ok("F", 2, 3),
      ok("G", 4, 3),
    ],
    links: pairs("AB BC CD DE AF FG GE"),
    src: "A",
    dst: "E",
    budget: 3,
  },
  {
    n: 4,
    title: "Flaky peer",
    tip: "B is unstable (~): it drops out the moment you send. Route around it.",
    nodes: [
      ok("A", 0, 2),
      flaky("B", 2, 2),
      ok("C", 4, 2),
      ok("D", 6, 2),
      ok("E", 1, 0),
      ok("F", 3, 0),
      ok("G", 1, 4),
      ok("H", 3, 4),
    ],
    links: pairs("AB BC CD AE EF FC AG GH HC"),
    src: "A",
    dst: "D",
    budget: 5,
  },
  {
    n: 5,
    title: "Down for maintenance",
    tip: "A greyed-out node is offline and can't take a cable at all.",
    nodes: [
      ok("A", 0, 2),
      ok("B", 2, 1),
      down("C", 2, 3),
      flaky("D", 4, 1),
      ok("E", 4, 3),
      ok("F", 6, 2),
      ok("G", 3, 2),
    ],
    links: pairs("AB AC BD BG CG CE DF GE EF DG"),
    src: "A",
    dst: "F",
    budget: 4,
  },
  {
    n: 6,
    title: "Ring network",
    tip: "The short cut through the middle is tempting. Is it stable?",
    nodes: [
      ok("A", 1, 2),
      ok("B", 1, 0),
      flaky("C", 3, 0),
      ok("D", 5, 0),
      ok("E", 5, 2),
      ok("F", 5, 4),
      ok("G", 3, 4),
      ok("H", 1, 4),
      flaky("I", 3, 2),
    ],
    links: pairs("AB BC CD DE AH HG GF FE AI IE CI IG"),
    src: "A",
    dst: "E",
    budget: 5,
  },
  {
    n: 7,
    title: "Three flaky peers",
    tip: "Three nodes will drop. The safe route is longer than it looks.",
    nodes: [
      ok("A", 0, 2),
      flaky("B", 1.5, 1),
      ok("C", 1.5, 3),
      flaky("D", 3, 2),
      ok("E", 3, 0),
      flaky("F", 4.5, 1),
      ok("G", 4.5, 3),
      ok("H", 5.5, 2),
      ok("I", 3, 4),
    ],
    links: pairs("AB AC BD BE CD CI DF DG DH EF FH GH IG"),
    src: "A",
    dst: "H",
    budget: 4,
  },
  {
    n: 8,
    title: "Long haul",
    tip: "Five cables, five hops. Nothing to spare.",
    nodes: [
      ok("A", 0, 0),
      ok("B", 2, 0),
      flaky("C", 4, 0),
      ok("D", 6, 0),
      ok("E", 6, 2),
      ok("F", 5, 4),
      ok("G", 0, 2),
      down("H", 2, 2),
      ok("I", 4, 2),
      ok("J", 0, 4),
      ok("K", 2, 4),
      ok("L", 4, 4),
    ],
    links: pairs("AB BC CD DE EF AG GH BH HI IC IE IF GJ JK KH KL LF"),
    src: "A",
    dst: "F",
    budget: 5,
  },
  {
    n: 9,
    title: "Mesh",
    tip: "Two peers in the middle will drop, and one is already down. Go the long way.",
    nodes: [
      ok("A", 0, 0),
      ok("B", 2, 0),
      ok("C", 4, 0),
      ok("D", 6, 0),
      ok("E", 0, 2),
      flaky("F", 2, 2),
      flaky("G", 4, 2),
      ok("H", 6, 2),
      ok("I", 0, 4),
      ok("J", 2, 4),
      down("K", 4, 4),
      ok("L", 6, 4),
    ],
    links: pairs("AB BC CD EF FG GH IJ JK KL AE EI BF FJ CG GK DH HL"),
    src: "E",
    dst: "H",
    budget: 6,
  },
  {
    n: 10,
    title: "Final deploy",
    tip: "Everything at once, and an exact budget.",
    nodes: [
      ok("A", 0, 2),
      ok("B", 1, 0.5),
      ok("C", 1, 3.5),
      flaky("D", 2.5, 0),
      down("E", 2.5, 2),
      ok("F", 2.5, 4),
      flaky("G", 4, 0.5),
      flaky("H", 4, 2),
      ok("I", 4, 3.5),
      ok("J", 5.5, 1),
      ok("K", 5.5, 3),
      ok("L", 6.5, 2),
    ],
    links: pairs("AB AC BD BE CE CF DG DE EF EH FI FH GH GJ HI HJ HK HL IK JL KL"),
    src: "A",
    dst: "L",
    budget: 5,
  },
];

export const linkKey = (a: string, b: string) => (a < b ? `${a}${b}` : `${b}${a}`);
export const nodeOf = (level: Level, id: string) => level.nodes.find((n) => n.id === id)!;
export const linkLength = (level: Level, [a, b]: [string, string]) => {
  const p = nodeOf(level, a);
  const q = nodeOf(level, b);
  return Math.hypot(p.x - q.x, p.y - q.y);
};

export const canLink = (level: Level, [a, b]: [string, string]) =>
  nodeOf(level, a).state !== "down" && nodeOf(level, b).state !== "down";

export function route(level: Level, keys: Iterable<string>, allowUnstable: boolean): string[] | null {
  const usable = new Set(keys);
  const passable = (id: string) => {
    const s = nodeOf(level, id).state;
    return s === "ok" || (allowUnstable && s === "unstable");
  };
  const prev = new Map<string, string>([[level.src, ""]]);
  const queue = [level.src];
  while (queue.length > 0) {
    const at = queue.shift()!;
    if (at === level.dst) {
      const path = [at];
      for (let p = prev.get(at)!; p !== ""; p = prev.get(p)!) path.unshift(p);
      return path;
    }
    for (const [a, b] of level.links) {
      if (!usable.has(linkKey(a, b))) continue;
      const other = a === at ? b : b === at ? a : null;
      if (!other || prev.has(other) || !passable(other)) continue;
      prev.set(other, at);
      queue.push(other);
    }
  }
  return null;
}

const allKeys = (level: Level) => level.links.filter((l) => canLink(level, l)).map(([a, b]) => linkKey(a, b));

export const parOf = (level: Level) => (route(level, allKeys(level), false)?.length ?? Infinity) - 1;
export const trapOf = (level: Level) => (route(level, allKeys(level), true)?.length ?? Infinity) - 1;

export function starsFor(used: number, par: number) {
  if (used <= par) return 3;
  if (used === par + 1) return 2;
  return 1;
}

export type Toggle = { laid: string[]; refused: "budget" | "offline" | null };

export function toggleLink(level: Level, laid: readonly string[], link: [string, string]): Toggle {
  const key = linkKey(...link);
  if (laid.includes(key)) return { laid: laid.filter((k) => k !== key), refused: null };
  if (!canLink(level, link)) return { laid: [...laid], refused: "offline" };
  if (laid.length >= level.budget) return { laid: [...laid], refused: "budget" };
  return { laid: [...laid, key], refused: null };
}

export type SendResult =
  | { ok: true; path: string[]; stars: number }
  | { ok: false; reason: "dropped"; path: string[]; at: string }
  | { ok: false; reason: "no-route" };

export function send(level: Level, laid: readonly string[]): SendResult {
  const safe = route(level, laid, false);
  if (safe) return { ok: true, path: safe, stars: starsFor(laid.length, parOf(level)) };
  const risky = route(level, laid, true);
  if (risky) {
    const at = risky.find((id) => nodeOf(level, id).state === "unstable")!;
    return { ok: false, reason: "dropped", path: risky.slice(0, risky.indexOf(at) + 1), at };
  }
  return { ok: false, reason: "no-route" };
}
