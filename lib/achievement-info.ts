import type { AchievementId } from "./achievements";

export type AchievementPlace = "section" | "game" | "terminal" | "grid" | "site";

type Info = { id: AchievementId; label: string; hint: string; place: AchievementPlace };

export const ACHIEVEMENTS = [
  { id: "terminal", label: "Opened the terminal", hint: "Press ~ (the key under Esc)", place: "terminal" },
  {
    id: "command",
    label: "Ran a terminal command",
    hint: "Open the terminal and type help",
    place: "terminal",
  },
  {
    id: "dotfile",
    label: "Read a hidden file",
    hint: "Terminals hide files that start with a dot",
    place: "terminal",
  },
  { id: "snake", label: "Played Snake", hint: "It lives on the 404 page", place: "game" },
  { id: "cosmostrike", label: "Found CosmoStrike", hint: "The Konami code opens it", place: "game" },
  { id: "arcade", label: "Played in the arcade", hint: "Arcade is in the menu", place: "game" },
  { id: "highscore", label: "Beat a par score", hint: "Every arcade game has a par", place: "game" },
  { id: "packet", label: "Routed every packet", hint: "Finish all ten Packet Router levels", place: "game" },
  { id: "daily", label: "Solved a daily route", hint: "A new Packet Router puzzle every day", place: "game" },
  { id: "grid", label: "Asked GRID", hint: "Press / and ask anything", place: "grid" },
  {
    id: "credits",
    label: "Rolled the credits",
    hint: "GRID knows a slash command it doesn't list",
    place: "grid",
  },
  { id: "tour", label: "Took the tour", hint: "Press t, or choose the tour in the Omnibar", place: "site" },
  {
    id: "omnibar",
    label: "Ran a command from the Omnibar",
    hint: "Press ⌘K, then pick a command",
    place: "site",
  },
  { id: "ink", label: "Found the hidden theme", hint: "Some things reward holding on", place: "site" },
  { id: "return", label: "Came back another day", hint: "Visit again tomorrow", place: "site" },
  { id: "city", label: "Turned the 3D city", hint: "Activity's skyline can be dragged", place: "section" },
  {
    id: "shard-experience",
    label: "Shard in Experience",
    hint: "Look where the timeline ends",
    place: "section",
  },
  { id: "shard-stack", label: "Shard in Stack", hint: "Look just below the stack", place: "section" },
  {
    id: "shard-activity",
    label: "Shard in Activity",
    hint: "Look beside the GitHub link at the end of Activity",
    place: "section",
  },
  {
    id: "shard-now",
    label: "Shard in Now",
    hint: "Check the date the Now section was updated",
    place: "section",
  },
] as const satisfies readonly Info[];
export const PLACE_LABELS: Record<AchievementPlace, string> = {
  section: "Around the page",
  game: "In the games",
  terminal: "In the terminal",
  grid: "In GRID",
  site: "Across the site",
};
