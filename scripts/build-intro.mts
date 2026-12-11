/**
 * Bundles the intro engine (lib/intro/engine, docs/INTRO.md) into public/intro/: engine.js (main thread),
 * engine-worker.js (OffscreenCanvas worker) and the chunk they share. It runs before `next build` and `next dev`;
 * public/intro/ is git-ignored. next.config.ts hashes the output into the head script's `?v=`, so a cached engine is
 * never stale.
 *
 * The 36- and 64-column portrait grids are baked in (only those two: the rest of generated/portrait.json stays out),
 * so the intro never waits on the network for them.
 *
 *   pnpm tsx scripts/build-intro.mts [--watch]
 */
import { build, context, type BuildOptions, type Plugin } from "esbuild";
import { readFileSync, rmSync } from "node:fs";
import { gzipSync } from "node:zlib";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const outdir = path.join(root, "public/intro");

/** generated/portrait.json → only the grids the intro draws. */
const portraitSlim: Plugin = {
  name: "portrait-slim",
  setup(b) {
    b.onLoad({ filter: /generated[\\/]portrait\.json$/ }, (args) => {
      const json = JSON.parse(readFileSync(args.path, "utf8")) as { grids: Record<string, unknown> };
      const grids = { s36: json.grids.s36, s64: json.grids.s64 };
      return { contents: JSON.stringify({ grids }), loader: "json" };
    });
  },
};

const options: BuildOptions = {
  absWorkingDir: root,
  entryPoints: {
    engine: "lib/intro/engine/main.ts",
    "engine-worker": "lib/intro/engine/worker.ts",
  },
  outdir,
  bundle: true,
  splitting: true,
  format: "esm",
  target: ["es2020", "safari15"],
  minify: true,
  legalComments: "none",
  chunkNames: "chunk-[hash]",
  alias: { "@": root },
  plugins: [portraitSlim],
  logLevel: "warning",
};

if (process.argv.includes("--watch")) {
  const ctx = await context(options);
  await ctx.watch();
  console.log("intro engine: watching lib/intro/engine");
} else {
  rmSync(outdir, { recursive: true, force: true });
  const res = await build({ ...options, metafile: true });
  let total = 0;
  for (const file of Object.keys(res.metafile.outputs)) {
    const gz = gzipSync(readFileSync(path.join(root, file))).length;
    total += gz;
    console.log(`  ${(gz / 1024).toFixed(1).padStart(5)} KB gz  ${path.relative(root, file)}`);
  }
  console.log(`intro engine: ${(total / 1024).toFixed(1)} KB gz in all`);
}
