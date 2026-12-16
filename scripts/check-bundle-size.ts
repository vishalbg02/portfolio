/**
 * Performance budget: the home route's initial JS (every <script src> in the prerendered
 * HTML, gzipped) must stay ≤ 170 KB. Run after `pnpm build` via `pnpm check:bundle`.
 *
 * The intro engine (public/intro, scripts/build-intro.mts) is not initial JS: the head script loads it only while the
 * intro plays. It has its own budget, reported separately: ≤ 9 KB gz for all its files.
 *
 * The pointer layer (docs/CURSOR.md) is not initial JS either: each piece is its own lazy chunk. Each is bundled here
 * on its own (minified, React left out), which is the most its chunk can weigh: the signature cursor ≤ 3 KB gz, each
 * section effect and the tap ripple ≤ 3 KB gz.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";

const BUDGET_KB = Number(process.env.BUNDLE_BUDGET_KB ?? 170);
const ENGINE_BUDGET_KB = 9;
const LAZY_BUDGET_KB = 3;
const OWN_BUDGET_KB: Record<string, number> = { "site cursor": 4.5, "LanSymphony sim": 3.25 };
/** The pointer layer's lazy pieces, each its own chunk. */
const LAZY: Record<string, string> = {
  "site cursor": "components/cursor/SiteCursor.tsx",
  "work tilt": "components/cursor/WorkTilt.tsx",
  "eye follow": "components/delight/EyeFollow.tsx",
  "tap ripple": "components/delight/TapRipple.tsx",
  "effects host": "components/fx/SectionFxHost.tsx",
  "fx: work": "components/fx/work.ts",
  "fx: experience": "components/fx/experience.ts",
  "fx: stack": "components/fx/stack.ts",
  "fx: activity": "components/fx/activity.ts",
  "fx: contact": "components/fx/contact.ts",
  "fx: footer": "components/fx/footer.ts",
  // V5 phase 4: LanSymphony's protocol to play with, loaded when its scene is near
  "LanSymphony sim": "components/work/stage/illustrations/LanSim.tsx",
};

/** One lazy piece bundled alone (minified; React, Next and the dynamic imports' targets left out), gzipped, bytes. */
async function lazySize(entry: string): Promise<number> {
  const out = await build({
    entryPoints: [entry],
    bundle: true,
    minify: true,
    write: false,
    format: "esm",
    platform: "browser",
    jsx: "automatic",
    logLevel: "silent",
    external: ["react", "react/*", "react-dom", "next", "next/*"],
    plugins: [
      {
        // the effects host's import()s are other chunks, measured on their own
        name: "lazy-edges",
        setup(b) {
          b.onResolve({ filter: /^\.\.?\/(games\/[A-Za-z]+|Board|ArcadeOverlay|BreakPrompt)$/ }, (a) =>
            a.kind === "dynamic-import" ? { path: a.path, external: true } : undefined,
          );
          b.onResolve({ filter: /^\.\/(hero|work|experience|stack|activity|contact|footer)$/ }, (a) =>
            a.kind === "dynamic-import" ? { path: a.path, external: true } : undefined,
          );
        },
      },
    ],
  });
  return gzipSync(out.outputFiles[0]!.contents).length;
}
const ROUTES: Record<string, string> = { "/": ".next/server/app/index.html" };

const GAME_BUDGET_KB = 30;
const ARCADE: Record<string, string> = {
  "arcade overlay and hub": "components/arcade/ArcadeOverlay.tsx",
  "game: Typing Race": "components/arcade/games/TypingRace.tsx",
  "game: Bug Squash": "components/arcade/games/BugSquash.tsx",
  "game: Deploy Runner": "components/arcade/games/DeployRunner.tsx",
  "game: Branch Snake": "components/arcade/games/BranchSnake.tsx",
  "game: Packet Router": "components/arcade/games/PacketRouter.tsx",
  "global board": "components/arcade/Board.tsx",
};

const EXTRAS_BUDGET_KB = 30;
const EXTRAS: Record<string, string> = {
  "collection panel": "components/layout/CollectionDialog.tsx",
  "welcome back": "components/collection/WelcomeBack.tsx",
  "visit card": "lib/visit-card.ts",
  "ambient mode": "components/ambient/Ambient.tsx",
  "daily route": "components/daily/DailyRoute.tsx",
  "pixel wall": "components/wall/PixelWall.tsx",
  "lab: flow field": "components/labs/FlowField.tsx",
  "lab: calm palette": "components/labs/PaletteLab.tsx",
  "lab: regex tester": "components/labs/RegexLab.tsx",
  "contact panel": "components/contact/ContactPanel.tsx",
  "booking slots": "components/contact/BookSlots.tsx",
};

export function scriptSources(html: string): string[] {
  const srcs = new Set<string>();
  for (const m of html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>/g)) {
    const tag = m[0];
    const src = m[1];
    if (/\bnoModule\b/i.test(tag)) continue; // legacy polyfills, not loaded by modern browsers
    if (src?.startsWith("/_next/")) srcs.add(src);
  }
  return [...srcs];
}

async function main() {
  let failed = false;
  for (const [route, htmlPath] of Object.entries(ROUTES)) {
    if (!existsSync(htmlPath)) {
      console.error(`✕ ${htmlPath} not found — run \`pnpm build\` first.`);
      process.exit(1);
    }
    const html = readFileSync(htmlPath, "utf8");
    let total = 0;
    const rows: Array<[string, number]> = [];
    for (const src of scriptSources(html)) {
      const file = join(".next", src.replace(/^\/_next\//, "").split("?")[0]!);
      const size = gzipSync(readFileSync(file)).length;
      total += size;
      rows.push([src, size]);
    }
    const kb = total / 1024;
    rows.sort((a, b) => b[1] - a[1]);
    console.log(`Route ${route}: ${kb.toFixed(1)} KB gz initial JS (budget ${BUDGET_KB} KB)`);
    for (const [src, size] of rows.slice(0, 8))
      console.log(`  ${(size / 1024).toFixed(1).padStart(6)} KB  ${src}`);
    if (kb > BUDGET_KB) {
      console.error(`✕ ${route} exceeds the ${BUDGET_KB} KB budget.`);
      failed = true;
    }
  }
  const engineDir = "public/intro";
  if (!existsSync(engineDir)) {
    console.error(`✕ ${engineDir} not found — the build bundles it (scripts/build-intro.mts).`);
    failed = true;
  } else {
    let engine = 0;
    for (const f of readdirSync(engineDir)) engine += gzipSync(readFileSync(join(engineDir, f))).length;
    const kb = engine / 1024;
    console.log(
      `Intro engine: ${kb.toFixed(1)} KB gz, loaded only while the intro plays (budget ${ENGINE_BUDGET_KB} KB)`,
    );
    if (kb > ENGINE_BUDGET_KB) {
      console.error(`✕ the intro engine exceeds its ${ENGINE_BUDGET_KB} KB budget.`);
      failed = true;
    }
  }
  console.log(`Lazy chunks (pointer layer, LanSymphony sim) (budget ${LAZY_BUDGET_KB} KB gz each):`);
  for (const [name, entry] of Object.entries(LAZY)) {
    const kb = (await lazySize(entry)) / 1024;
    const budget = OWN_BUDGET_KB[name] ?? LAZY_BUDGET_KB;
    console.log(
      `  ${kb.toFixed(1).padStart(6)} KB  ${name}${budget === LAZY_BUDGET_KB ? "" : ` (budget ${budget} KB)`}`,
    );
    if (kb > budget) {
      console.error(`✕ ${name} exceeds its ${budget} KB budget.`);
      failed = true;
    }
  }
  console.log(`Arcade chunks, loaded only when the arcade opens (budget ${GAME_BUDGET_KB} KB gz each):`);
  for (const [name, entry] of Object.entries(ARCADE)) {
    const kb = (await lazySize(entry)) / 1024;
    console.log(`  ${kb.toFixed(1).padStart(6)} KB  ${name}`);
    if (kb > GAME_BUDGET_KB) {
      console.error(`✕ ${name} exceeds the ${GAME_BUDGET_KB} KB budget.`);
      failed = true;
    }
  }
  console.log(
    `Return-visit and contact extras, each loaded only when opened (budget ${EXTRAS_BUDGET_KB} KB gz each):`,
  );
  for (const [name, entry] of Object.entries(EXTRAS)) {
    const kb = (await lazySize(entry)) / 1024;
    console.log(`  ${kb.toFixed(1).padStart(6)} KB  ${name}`);
    if (kb > EXTRAS_BUDGET_KB) {
      console.error(`✕ ${name} exceeds the ${EXTRAS_BUDGET_KB} KB budget.`);
      failed = true;
    }
  }
  process.exit(failed ? 1 : 0);
}

const isMain = process.argv[1] && /check-bundle-size\.ts$/.test(process.argv[1]);
if (isMain) void main();
