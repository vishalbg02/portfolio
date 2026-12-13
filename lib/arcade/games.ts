export const GAME_IDS = ["typing", "squash", "runner", "snake", "packet"] as const;
export type GameId = (typeof GAME_IDS)[number];

export type GameCursor =
  | { cursor: "text" }
  | { cursor: "aim"; label: string }
  | { cursor: "button"; label: string }
  | { cursor: "play"; label: string }
  | { cursor: "drag"; label: string };

export type GameInfo = {
  id: GameId;
  title: string;
  tagline: string;
  about: string;
  keys: string;
  touch: string;
  howTo: string[];
  unit: string;
  par: number;
  parLabel: string;
  board: boolean;
  maxScore: number;
  maxRate: number;
  pointer: GameCursor;
};

export const GAMES: Record<GameId, GameInfo> = {
  typing: {
    id: "typing",
    title: "Typing Race",
    tagline: "Ship the commit",
    about:
      "Type real commands, git messages and snippets from his stack (Spring Boot, Next.js, Firebase, Flutter, SQL) in 30-second rounds that get harder as you go.",
    keys: "Type the line, Esc pauses",
    touch: "Tap the field and type",
    howTo: [
      "Type the line exactly as shown. A wrong key is not accepted and counts against accuracy.",
      "Finish a line to ship it. Ship lines without a typo to build a streak.",
      "Commands first, then git messages, then code. The round lasts 30 seconds.",
    ],
    unit: "WPM",
    par: 40,
    parLabel: "40 WPM",
    board: true,
    maxScore: 250,
    maxRate: 0,
    pointer: { cursor: "text" },
  },
  squash: {
    id: "squash",
    title: "Bug Squash",
    tagline: "Keep production clean",
    about:
      "Bugs crawl down a fake app toward the production bar. Squash them, leave the green features alone, and chain hits for a combo.",
    keys: "Keys 1 to 5 squash the lowest bug in a lane",
    touch: "Tap a bug",
    howTo: [
      "Squash bugs before they reach the production bar. Three that get through end the round.",
      "Fast bugs are worth more. Armored bugs take two hits.",
      "Green ✓ features are not bugs: hitting one costs points and your combo.",
      "Hits close together build a combo, up to four times the points.",
    ],
    unit: "points",
    par: 600,
    parLabel: "600 points",
    board: true,
    maxScore: 20_000,
    maxRate: 0.4,
    pointer: { cursor: "aim", label: "Squash" },
  },
  runner: {
    id: "runner",
    title: "Deploy Runner",
    tagline: "Dodge the pipeline",
    about:
      "A one-button runner: a deploy rocket jumps merge conflicts and failing tests, ducks null pointers by staying low, and collects green checks as it speeds up.",
    keys: "Space, ↑ or W jumps, ↓ drops faster",
    touch: "Tap to jump",
    howTo: [
      "Jump over merge conflicts and failing tests.",
      "Null pointers float at head height: stay on the ground and they pass over you.",
      "Collect ✓ checks for 50 points each. The pipeline speeds up the longer you last.",
    ],
    unit: "points",
    par: 1000,
    parLabel: "1,000 points",
    board: true,
    maxScore: 200_000,
    maxRate: 0.25,
    pointer: { cursor: "play", label: "Jump" },
  },
  snake: {
    id: "snake",
    title: "Branch Snake",
    tagline: "Grow the branch",
    about:
      "Snake, as a git branch: every commit you collect grows it, and merge conflicts appear on the board as it gets longer.",
    keys: "Arrow keys or WASD, Esc pauses",
    touch: "Swipe to turn",
    howTo: [
      "Collect commits to grow the branch.",
      "Every third commit leaves a merge conflict on the board. Running into one, a wall or the branch itself ends the game.",
      "The branch speeds up as it grows.",
    ],
    unit: "commits",
    par: 15,
    parLabel: "15 commits",
    board: true,
    maxScore: 256,
    maxRate: 0.02,
    pointer: { cursor: "drag", label: "Swipe" },
  },
  packet: {
    id: "packet",
    title: "Packet Router",
    tagline: "Get the packet through",
    about:
      "A puzzle inspired by LanSymphony, his peer-to-peer project: lay cables between peers so a packet reaches its destination, while unstable nodes drop out when you send. Ten hand-made levels.",
    keys: "Tab to a cable, Enter lays it, S sends",
    touch: "Tap a dashed line, then Send",
    howTo: [
      "Tap a dashed line to lay a cable between two peers. Tap it again to remove it.",
      "Connect the source ● to the destination ◎ within the cable budget, then press Send.",
      "Nodes marked ~ are unstable: they drop out the moment you send, so route around them.",
    ],
    unit: "stars",
    par: 10,
    parLabel: "all 10 levels",
    board: false,
    maxScore: 30,
    maxRate: 0,
    pointer: { cursor: "button", label: "Link" },
  },
};

export const isGameId = (v: unknown): v is GameId =>
  typeof v === "string" && (GAME_IDS as readonly string[]).includes(v);

const ALIASES: Array<[GameId, RegExp]> = [
  ["typing", /\btyping( race)?\b|\bship the commit\b|\btype\b/],
  ["squash", /\bbug ?squash\b|\bbugs?\b|\bsquash\b/],
  ["runner", /\bdeploy ?runner\b|\brunner\b|\bdeploy\b|\brocket\b/],
  ["snake", /\bbranch ?snake\b|\bsnake\b/],
  ["packet", /\bpacket( router)?\b|\brouter\b|\bpuzzle\b/],
];

export const findGame = (text: string): GameId | null =>
  ALIASES.find(([, re]) => re.test(text.toLowerCase()))?.[0] ?? null;

export const formatScore = (id: GameId, score: number) =>
  `${score.toLocaleString("en-US")} ${GAMES[id].unit}`;
