import { site } from "@/lib/site";
import { readPalette } from "./canvas";
import { GAMES, formatScore, type GameId } from "./games";

export const SHARE_W = 1200;
export const SHARE_H = 630;

export const shareUrl = (id: GameId) => `${site.url}/arcade?play=${id}`;
export const shareText = (id: GameId, score: number) =>
  `I scored ${formatScore(id, score)} in ${GAMES[id].title} on ${new URL(site.url).host}. Your turn:`;

const MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";
const SANS = "system-ui, -apple-system, Segoe UI, sans-serif";

export function drawShareCard(ctx: CanvasRenderingContext2D, id: GameId, score: number, best: number) {
  const p = readPalette();
  const g = GAMES[id];
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, SHARE_W, SHARE_H);
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 2;
  ctx.strokeRect(40, 40, SHARE_W - 80, SHARE_H - 80);
  ctx.fillStyle = p.muted;
  ctx.font = `28px ${MONO}`;
  ctx.fillText(`${site.wordmark}/arcade`, 88, 120);
  ctx.fillStyle = p.text;
  ctx.font = `600 64px ${SANS}`;
  ctx.fillText(g.title, 88, 230);
  ctx.fillStyle = p.muted;
  ctx.font = `30px ${SANS}`;
  ctx.fillText(g.tagline, 88, 280);
  ctx.fillStyle = p.accent;
  ctx.font = `700 120px ${MONO}`;
  ctx.fillText(score.toLocaleString("en-US"), 88, 430);
  const wide = ctx.measureText(score.toLocaleString("en-US")).width;
  ctx.fillStyle = p.text;
  ctx.font = `36px ${MONO}`;
  ctx.fillText(g.unit, 88 + wide + 24, 430);
  ctx.fillStyle = p.muted;
  ctx.font = `26px ${MONO}`;
  ctx.fillText(
    best > score ? `best ${formatScore(id, best)} · par ${g.parLabel}` : `par ${g.parLabel}`,
    88,
    490,
  );
  ctx.fillStyle = p.text;
  ctx.font = `28px ${MONO}`;
  ctx.textAlign = "right";
  ctx.fillText(new URL(site.url).host, SHARE_W - 88, SHARE_H - 88);
  ctx.textAlign = "left";
  ctx.fillStyle = p.accent;
  for (let i = 0; i < 5; i++) ctx.fillRect(88 + i * 22, SHARE_H - 108, 14, 14);
}

export async function shareCardBlob(id: GameId, score: number, best: number): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = SHARE_W;
  canvas.height = SHARE_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  drawShareCard(ctx, id, score, best);
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
}

export type ShareOutcome = "shared" | "saved" | "cancelled" | "failed";

export async function shareScore(id: GameId, score: number, best: number): Promise<ShareOutcome> {
  const blob = await shareCardBlob(id, score, best);
  const url = shareUrl(id);
  const text = shareText(id, score);
  const file = blob ? new File([blob], `vishalbg-arcade-${id}.png`, { type: "image/png" }) : null;
  if (file && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: GAMES[id].title, text, url });
      return "shared";
    } catch (e) {
      return (e as Error).name === "AbortError" ? "cancelled" : "failed";
    }
  }
  if (!blob) return "failed";
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = file!.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(href), 4000);
  return "saved";
}
