import { type AchievementId } from "@/lib/achievements";
import { ACHIEVEMENTS } from "@/lib/achievement-info";
import { readPalette } from "@/lib/arcade/canvas";
import { GAMES, GAME_IDS, formatScore, type GameId } from "@/lib/arcade/games";
import { readProgress, type Progress } from "@/lib/arcade/progress";
import { readDaily, type DailyState } from "@/lib/arcade/daily";
import { site } from "@/lib/site";

export const CARD_W = 750;
export const CARD_H = 1050;

const MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";
const SANS = "system-ui, -apple-system, Segoe UI, sans-serif";

export const RANKS = [
  { at: 0, name: "Visitor" },
  { at: 5, name: "Explorer" },
  { at: 10, name: "Pathfinder" },
  { at: 15, name: "Cartographer" },
  { at: ACHIEVEMENTS.length, name: "Full set" },
] as const;

export const rankFor = (count: number) => [...RANKS].reverse().find((r) => count >= r.at)!.name;

export function bestGame(p: Progress): { id: GameId; score: number } | null {
  const scored = GAME_IDS.filter((id) => id !== "packet" && p.games[id].best > 0);
  if (!scored.length) return null;
  const id = scored.reduce((a, b) =>
    p.games[b].best / GAMES[b].par > p.games[a].best / GAMES[a].par ? b : a,
  );
  return { id, score: p.games[id].best };
}

export type CardFacts = {
  found: readonly AchievementId[];
  best: { id: GameId; score: number } | null;
  streak: number;
  date: string;
};

export function cardFacts(
  found: readonly AchievementId[],
  p: Progress,
  daily: DailyState,
  now: Date,
): CardFacts {
  return {
    found,
    best: bestGame(p),
    streak: daily.streak,
    date: new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(now),
  };
}

export function drawVisitCard(ctx: CanvasRenderingContext2D, f: CardFacts) {
  const p = readPalette();
  const count = f.found.length;
  const complete = count === ACHIEVEMENTS.length;
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.strokeStyle = complete ? p.accent : p.border2;
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, CARD_W - 56, CARD_H - 56);
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 1;
  ctx.strokeRect(44, 44, CARD_W - 88, CARD_H - 88);

  ctx.fillStyle = p.muted;
  ctx.font = `22px ${MONO}`;
  ctx.fillText(`${new URL(site.url).host} · visit card`, 76, 104);
  ctx.textAlign = "right";
  ctx.fillText(f.date, CARD_W - 76, 104);
  ctx.textAlign = "left";

  ctx.fillStyle = p.text;
  ctx.font = `600 68px ${SANS}`;
  ctx.fillText(rankFor(count), 76, 210);
  ctx.fillStyle = p.muted;
  ctx.font = `26px ${SANS}`;
  ctx.fillText(`${count} of ${ACHIEVEMENTS.length} secrets found`, 76, 256);

  const cols = 5;
  const size = 92;
  const gap = 22;
  const left = (CARD_W - (cols * size + (cols - 1) * gap)) / 2;
  ACHIEVEMENTS.forEach((a, i) => {
    const x = left + (i % cols) * (size + gap);
    const y = 300 + Math.floor(i / cols) * (size + gap);
    if (f.found.includes(a.id)) {
      ctx.fillStyle = p.accent;
      ctx.fillRect(x, y, size, size);
    } else {
      ctx.strokeStyle = p.border2;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);
    }
  });

  const lines: [string, string][] = [
    [
      "Best game",
      f.best ? `${GAMES[f.best.id].title}: ${formatScore(f.best.id, f.best.score)}` : "Not played yet",
    ],
    ["Daily streak", f.streak > 0 ? `${f.streak} day${f.streak === 1 ? "" : "s"}` : "No streak yet"],
  ];
  let y = 818;
  for (const [label, value] of lines) {
    ctx.fillStyle = p.muted;
    ctx.font = `22px ${MONO}`;
    ctx.fillText(label.toUpperCase(), 76, y);
    ctx.fillStyle = p.text;
    ctx.font = `30px ${SANS}`;
    ctx.fillText(value, 76, y + 40);
    y += 92;
  }

  ctx.fillStyle = complete ? p.accent : p.muted;
  ctx.font = `22px ${MONO}`;
  ctx.textAlign = "right";
  ctx.fillText(complete ? "◆ full set" : site.wordmark, CARD_W - 76, CARD_H - 76);
  ctx.textAlign = "left";
}

export async function visitCardBlob(f: CardFacts): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  drawVisitCard(ctx, f);
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
}

export async function shareVisitCard(found: readonly AchievementId[]): Promise<"shared" | "saved"> {
  const facts = cardFacts(found, readProgress(), readDaily(), new Date());
  const blob = await visitCardBlob(facts);
  if (!blob) throw new Error("no canvas");
  const file = new File([blob], "vishalbg-visit-card.png", { type: "image/png" });
  const text = `My visit card from ${new URL(site.url).host}: ${rankFor(found.length)}, ${found.length}/${ACHIEVEMENTS.length} secrets found.`;
  if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text, url: site.url });
      return "shared";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "shared";
    }
  }
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(href), 4000);
  return "saved";
}
