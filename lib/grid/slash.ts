export type SlashCommand = { name: string; hint: string };

export const SLASH_COMMANDS: SlashCommand[] = [
  { name: "/hire", hint: "The short case for hiring him, and a calendar" },
  { name: "/brief", hint: "The 30-second brief" },
  { name: "/roast-my-resume", hint: "A light roast, from his own résumé" },
  { name: "/coffee", hint: "Book a 15-minute call" },
  { name: "/tour", hint: "The 60-second guided tour" },
  { name: "/play", hint: "Open the arcade, or /play runner" },
  { name: "/clear", hint: "Start a new chat" },
];

export function slashMatches(input: string): SlashCommand[] {
  const typed = input.trim().toLowerCase();
  if (!typed.startsWith("/") || /\s/.test(typed)) return [];
  return SLASH_COMMANDS.filter((c) => c.name.startsWith(typed));
}
