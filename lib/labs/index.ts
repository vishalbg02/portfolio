export const LABS = [
  {
    id: "flow",
    title: "Flow field",
    kind: "Generative toy",
    blurb: "Thin lines drift on an invisible wind. Move the pointer through them to stir a slow whirl.",
  },
  {
    id: "palette",
    title: "Calm palette",
    kind: "Developer tool",
    blurb:
      "Turn one colour into a ten-step scale and a matching neutral, with contrast ratios and CSS variables.",
  },
  {
    id: "regex",
    title: "Regex tester",
    kind: "Developer tool",
    blurb:
      "Try a regular expression on some text and see every match and group, safely stopped if it runs away.",
  },
] as const;

export type LabId = (typeof LABS)[number]["id"];
export const isLabId = (v: string): v is LabId => LABS.some((l) => l.id === v);
