/**
 * `pnpm start:e2e [port]`: the production build on a port (default 3100) with every key blanked, for e2e runs that
 * reuse a server (E2E_BASE_URL=http://localhost:3100). A plain `pnpm start` reads .env.local and would let tests send
 * real email or call paid APIs.
 */
import { spawn } from "node:child_process";
import { HERMETIC_ENV } from "../tests/e2e/hermetic-env";

const port = process.argv[2] ?? "3100";
const child = spawn("pnpm", ["exec", "next", "start", "--port", port], {
  stdio: "inherit",
  env: { ...process.env, ...HERMETIC_ENV },
});
child.on("exit", (code) => process.exit(code ?? 0));
for (const sig of ["SIGINT", "SIGTERM"] as const) process.on(sig, () => child.kill(sig));
