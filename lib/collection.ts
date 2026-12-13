import { ACHIEVEMENT_COUNT, type AchievementId } from "@/lib/achievements";
import type { CursorSkin } from "@/lib/cursor/skin";

export type Reward =
  | { kind: "cursor"; skin: CursorSkin; name: string }
  | { kind: "theme"; name: string }
  | { kind: "note"; title: string; body: string }
  | { kind: "fact"; body: string };

const note = (title: string, body: string): Reward => ({ kind: "note", title, body });

export const REWARDS: Record<AchievementId, Reward> = {
  terminal: { kind: "cursor", skin: "block", name: "Block" },
  command: note(
    "How the terminal works",
    "The terminal is its own small chunk, fetched the first time you press ~. Its commands are a plain table, and every answer is built from the same content files as the page.",
  ),
  dotfile: { kind: "cursor", skin: "hollow", name: "Hollow" },
  snake: note(
    "Two snakes, one set of rules",
    "The 404 page's Snake and the arcade's Branch Snake share one tested module for movement, growth and crashes.",
  ),
  cosmostrike: {
    kind: "fact",
    body: "He led the team behind CosmoStrike, which took 1st Place at Gamecraft (Aug 2024).",
  },
  arcade: note(
    "How the arcade stays light",
    "Each game is its own chunk under 10 KB gzipped, loaded only when you open it. The canvas games step at a fixed 60 Hz and pause the moment the tab is hidden.",
  ),
  highscore: { kind: "fact", body: "He speaks English, Kannada and Telugu." },
  packet: {
    kind: "fact",
    body: "Packet Router is inspired by LanSymphony, which took 2nd Place at Windsurf × The AI Collective OpenBuild (Aug 2025, 20+ teams).",
  },
  daily: note(
    "Where the daily route comes from",
    "Each day's puzzle is generated from the date with a seeded generator and checked for a solution before you see it, so everyone gets the same one.",
  ),
  grid: note(
    "Why GRID can say no",
    "GRID answers obvious requests with a fixed router before any model runs, and a refusal gate stops questions this site's content can't support.",
  ),
  credits: note(
    "Credits",
    "Built with Next.js, React, TypeScript and Tailwind CSS, hosted on Vercel. GRID reads from an embedding index of this site's own content and cites every passage it uses.",
  ),
  tour: note(
    "The tour checks its own facts",
    "Each caption in the 60-second tour is written as a function of the profile file, and a test checks every name and number in it against that file.",
  ),
  omnibar: { kind: "cursor", skin: "frame", name: "Frame" },
  ink: { kind: "theme", name: "Ink" },
  return: note(
    "What a return visit remembers",
    "Your visits, finds and scores are kept in this browser only. Nothing about them is sent anywhere.",
  ),
  city: note(
    "The city is the calendar",
    "Each tower in the 3D city is one day of his real contribution calendar; its height grows with the square root of that day's commits.",
  ),
  "shard-experience": note(
    "How the timeline draws",
    "The experience graph is driven by one scroll-linked value and stops listening once you have scrolled past it.",
  ),
  "shard-stack": note(
    "A constellation that never moves around",
    "The stack constellation's force layout has no randomness: it starts from fixed positions, so the same screen width always gets the same arrangement.",
  ),
  "shard-activity": note(
    "Activity never goes blank",
    "Activity uses GitHub's live data when a token is set and a committed snapshot otherwise, so the section always has something true to show.",
  ),
  "shard-now": note(
    "One file, two places",
    "The Now section on the home page and the /now page both read the same file, so they can't disagree.",
  ),
};

export const FINAL_REWARD = {
  skin: "orbit" as const,
  name: "Orbit",
  title: "The full set",
  body: `You found all ${ACHIEVEMENT_COUNT}. The Orbit cursor is yours, and your visit card now carries the full-set mark.`,
};

export const rewardLine = (r: Reward) =>
  r.kind === "cursor"
    ? `Unlocked the ${r.name} cursor.`
    : r.kind === "theme"
      ? `Unlocked the ${r.name} theme.`
      : r.kind === "note"
        ? `Unlocked a note: ${r.title}.`
        : r.body;

export const unlockedSkins = (found: readonly AchievementId[]): CursorSkin[] => {
  const skins = found.flatMap((id) => {
    const r = REWARDS[id];
    return r.kind === "cursor" ? [r.skin] : [];
  });
  return found.length === ACHIEVEMENT_COUNT ? [...skins, FINAL_REWARD.skin] : skins;
};
