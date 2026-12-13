import { profile } from "@/content/profile";
import { shipped } from "@/lib/site";
import { SLASH_COMMANDS } from "@/lib/grid/slash";
import { GAMES, findGame } from "@/lib/arcade/games";
import { bookPart, briefPart, gamePart, tourPart } from "./cards";
import { SourceRegistry } from "./sources";
import type { Routed } from "./router";

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function roast(): Routed {
  const reg = new SourceRegistry();
  const resume = reg.addLink("resume", "Résumé", "/resume");
  const work = reg.addLink("work", "Selected work", "/#work");
  const internships = profile.experience.filter((e) => e.kind === "internship").length;
  const freelance = profile.experience.filter((e) => e.kind === "freelance").length;
  const metrics = profile.projects.flatMap((p) => p.metrics);
  const blank = metrics.filter((m) => m.value === null).length;
  const studying = profile.education.find((e) => /\bmca\b|master of computer/i.test(e.degree));
  const before = studying ? ", all before finishing his MCA" : "";
  const busy = [
    count(profile.projects.length, "featured project"),
    count(internships, "internship"),
    ...(freelance ? [count(freelance, "freelance gig")] : []),
    count(profile.recognition.length, "hackathon podium"),
  ];
  const burn =
    metrics.length === 0
      ? "The real burn: not one impact number anywhere."
      : blank === 0
        ? "The real burn: there isn't one. Every impact number is filled in. Annoying."
        : `The real burn: ${blank} of the ${metrics.length} impact numbers on his projects are still blank, and recruiters do love a number. ${work}`;
  return {
    parts: [],
    text: `Roast, as ordered. ${busy.slice(0, -1).join(", ")} and ${busy.at(-1)}${before}. ${resume} Someone should tell him about weekends. ${burn}`,
    sources: reg.all(),
  };
}

export function routeSlash(text: string, brief: () => Routed): Routed | null {
  const command = text.trim().toLowerCase().split(/\s+/)[0]!;
  if (!command.startsWith("/")) return null;
  switch (command) {
    case "/hire": {
      const b = brief();
      return {
        parts: [
          { tool: "brief_me", part: briefPart() },
          { tool: "book_call", part: bookPart() },
        ],
        text: `Sensible. Here's the 30-second case for him, and a calendar. ${b.sources.length ? "[1]" : ""}`.trim(),
        sources: b.sources.slice(0, 1),
      };
    }
    case "/brief":
      return brief();
    case "/coffee":
      return {
        parts: [{ tool: "book_call", part: bookPart() }],
        text: "I can't pour one, but I can book the call it goes with.",
        sources: [],
      };
    case "/roast-my-resume":
    case "/roast":
      return roast();
    case "/tour":
      if (!shipped.tour) return null;
      return {
        parts: [{ tool: "start_tour", part: tourPart() }],
        text: "Starting the 60-second tour. Esc stops it.",
        sources: [],
      };
    case "/play": {
      const rest = text.trim().split(/\s+/).slice(1).join(" ");
      const game = rest ? findGame(rest) : null;
      return {
        parts: [{ tool: "open_arcade", part: gamePart(game, true) }],
        text: game
          ? `Loading ${GAMES[game].title}. Esc pauses it.`
          : "Opening the arcade. Pick a game; Esc closes it.",
        sources: [],
      };
    }
    case "/credits":
      return {
        parts: [],
        text: `Rolling the credits. ${profile.name} designed and built this site with Next.js, React, TypeScript and Tailwind CSS, hosted on Vercel. I answer from an embedding index of the site's own content and cite every passage I use. You found a hidden command, so it's in your collection now.`,
        sources: [],
      };
    default:
      return {
        parts: [],
        text: `I don't know ${command}. Try ${SLASH_COMMANDS.filter((c) => c.name !== "/clear")
          .map((c) => c.name)
          .join(", ")}.`,
        sources: [],
      };
  }
}
