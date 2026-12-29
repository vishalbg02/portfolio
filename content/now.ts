import { profile } from "@/content/profile";
import { workStatus } from "@/lib/content/work-status";

/**
 * /now — what Vishal is doing at the moment. Facts come from profile.ts wherever they exist, so
 * this page can't contradict the rest of the site. Bump `updatedAt` whenever you edit it.
 * Fields set to null are hidden.
 */
const mca = profile.education[0];
const ws = workStatus(profile);

export const now = {
  updatedAt: "2026-12-29",
  // Shown only while a role is marked current in profile.ts (the Social Agent internship ended Mar 2026).
  working: ws.currentRole
    ? `${ws.currentRole.role} at ${ws.currentRole.company.split(",")[0]} (${ws.currentRole.period}).`
    : null,
  studying: mca ? `${mca.degree} at ${mca.school}, ${mca.period}.` : null,
  building:
    "App Weft, an open-source MCP server that lets Claude Code and Codex work on one shared thread. Version 0.4.4 is on npm and PyPI.",
  lookingFor: `${profile.status}. ${profile.workPreferences.locations}; ${profile.workPreferences.modes.join(", ").toLowerCase()} all fine. ${profile.workPreferences.startDate}.`,
  reading: null as string | null, // TODO(vishal): a book or paper you're reading
  learning: "Pushing through the MCA programme at CHRIST, one semester at a time.",
  elsewhere: "When I'm free I build things: side projects, mostly.",
} as const;
