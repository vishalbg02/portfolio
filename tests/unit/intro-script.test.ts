import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import {
  ENGINE_SRC,
  INTRO_KEY,
  INTRO_SCRIPT,
  INTRO_TIMES,
  REPLAY_KEY,
  SEEN_FOR_MS,
  SEEN_KEY,
} from "@/lib/intro/script";

type Store = Record<string, string> | "blocked";
type Env = {
  path?: string;
  search?: string;
  hash?: string;
  reduce?: boolean;
  phone?: boolean;
  connection?: { saveData?: boolean; effectiveType?: string };
  session?: Store;
  local?: Store;
  now?: number;
};

const NOW = Date.UTC(2026, 11, 11, 12);

function fakeStorage(init: Store | undefined) {
  const store = init === "blocked" ? null : { ...(init ?? {}) };
  const guard = () => {
    if (!store) throw new Error("blocked");
    return store;
  };
  return {
    store,
    api: {
      getItem: (k: string) => guard()[k] ?? null,
      setItem: (k: string, v: string) => {
        guard()[k] = v;
      },
      removeItem: (k: string) => {
        delete guard()[k];
      },
    },
  };
}

/** Runs the exact shipped script against a fake window; returns what it did to <html>, its listeners and timers. */
function run(env: Env = {}) {
  const attrs = new Map<string, string>();
  const listeners = new Map<string, () => void>();
  const timers: Array<{ fn: () => void; ms: number }> = [];
  const scripts: Array<{ type: string; src: string }> = [];
  const fetched: string[] = [];
  const session = fakeStorage(env.session);
  const local = fakeStorage(env.local);
  const window: Record<string, unknown> = {
    sessionStorage: session.api,
    localStorage: local.api,
    matchMedia: (q: string) => ({
      matches: q.includes("reduce")
        ? Boolean(env.reduce)
        : q.includes("max-width")
          ? Boolean(env.phone)
          : false,
    }),
    addEventListener: (type: string, fn: () => void) => listeners.set(type, fn),
    removeEventListener: (type: string) => listeners.delete(type),
    setTimeout: (fn: () => void, ms: number) => timers.push({ fn, ms }),
  };
  const document = {
    documentElement: {
      setAttribute: (k: string, v: string) => attrs.set(k, v),
      getAttribute: (k: string) => attrs.get(k) ?? null,
      hasAttribute: (k: string) => attrs.has(k),
    },
    createElement: () => ({ type: "", src: "" }),
    head: { appendChild: (s: { type: string; src: string }) => scripts.push(s) },
  };
  const now = env.now ?? NOW;
  runInNewContext(INTRO_SCRIPT, {
    window,
    document,
    location: { pathname: env.path ?? "/", search: env.search ?? "", hash: env.hash ?? "" },
    navigator: { connection: env.connection },
    Date: { now: () => now },
    fetch: (url: string) => {
      fetched.push(url);
      return { then: () => ({}) };
    },
  });
  const state = () => attrs.get("data-intro");
  return {
    attrs,
    state,
    listeners,
    timers,
    scripts,
    fetched,
    session: session.store,
    local: local.store,
    window,
  };
}

describe("intro head script: decide before the first paint", () => {
  it("plays the full intro on a first visit, and remembers it for the session and for 30 days", () => {
    const r = run();
    expect(r.state()).toBe("play");
    expect(r.session![INTRO_KEY]).toBe("1");
    expect(r.local![SEEN_KEY]).toBe(String(NOW));
    expect(r.attrs.has("data-intro-replay")).toBe(false);
    expect(r.window.__intro).toMatchObject({ t0: NOW, kind: "full", end: INTRO_TIMES.full.wide });
  });

  it("is 4.8 s on a phone", () => {
    expect(run({ phone: true }).window.__intro).toMatchObject({ kind: "full", end: INTRO_TIMES.full.phone });
  });

  it("plays the short version in a new session within 30 days of a full one, and keeps the old date", () => {
    const seen = String(NOW - SEEN_FOR_MS + 60_000);
    const r = run({ local: { [SEEN_KEY]: seen } });
    expect(r.state()).toBe("short");
    expect(r.window.__intro).toMatchObject({ kind: "short", end: INTRO_TIMES.short.wide });
    expect(r.local![SEEN_KEY]).toBe(seen);
    expect(r.session![INTRO_KEY]).toBe("1");
  });

  it("plays the full one again after 30 days", () => {
    const r = run({ local: { [SEEN_KEY]: String(NOW - SEEN_FOR_MS - 1) } });
    expect(r.state()).toBe("play");
    expect(r.local![SEEN_KEY]).toBe(String(NOW));
  });

  it("plays the short version when localStorage is blocked (a blocked store must not replay 5.6 s every load)", () => {
    expect(run({ local: "blocked" }).state()).toBe("short");
  });

  it.each<[string, Env]>([
    ["a second visit in the same session", { session: { [INTRO_KEY]: "1" } }],
    ["an inner page", { path: "/work/talnio" }],
    ["Recruiter Mode", { path: "/recruiter" }],
    ["a deep link to a section", { hash: "#contact" }],
    ["a proof link", { hash: "#proof=experience" }],
    ["?nointro", { search: "?nointro" }],
    ["?nointro=1 among other params", { search: "?a=1&nointro=1" }],
    ["the tour link", { search: "?tour=1" }],
    ["a personal company link (?c=)", { search: "?c=abc.123" }],
    ["a GRID chat link (?chat=)", { search: "?chat=hello" }],
    ["prefers-reduced-motion", { reduce: true }],
    ["Save-Data", { connection: { saveData: true } }],
    ["a 2G connection", { connection: { effectiveType: "2g" } }],
    ["a slow-2G connection", { connection: { effectiveType: "slow-2g" } }],
  ])("skips on %s", (_name, env) => {
    const r = run(env);
    expect(r.state()).toBe("skip");
    expect(r.listeners.size).toBe(0);
    expect(r.timers).toHaveLength(0);
    expect(r.scripts).toHaveLength(0);
  });

  it("plays on 3G and 4G, and without the Network Information API", () => {
    expect(run({ connection: { effectiveType: "3g" } }).state()).toBe("play");
    expect(run({ connection: { effectiveType: "4g" } }).state()).toBe("play");
    expect(run({ connection: undefined }).state()).toBe("play");
  });

  it("does not treat ?tournament, ?nointroduction, ?cat or ?chatter as its flags", () => {
    for (const search of ["?tournament=x", "?nointroduction", "?cat=1", "?chatter=1"])
      expect(run({ search }).state()).toBe("play");
  });

  it("'Replay intro' plays the full one once more, marked as a replay, even after it was seen", () => {
    const r = run({ session: { [INTRO_KEY]: "1", [REPLAY_KEY]: "1" }, local: { [SEEN_KEY]: String(NOW) } });
    expect(r.state()).toBe("play");
    expect(r.attrs.has("data-intro-replay")).toBe(true);
    expect(r.session![REPLAY_KEY]).toBeUndefined(); // only once
    expect(r.fetched).toHaveLength(0); // the page's badges fetch their own status after a replay
    // but never against reduced motion
    expect(run({ reduce: true, session: { [REPLAY_KEY]: "1" } }).state()).toBe("skip");
  });

  it("injects the engine module, and starts the shared status request on a full intro only", () => {
    const full = run();
    expect(full.scripts).toEqual([{ type: "module", src: ENGINE_SRC }]);
    expect(full.fetched).toEqual(["/api/status"]);
    const short = run({ local: { [SEEN_KEY]: String(NOW) } });
    expect(short.scripts).toHaveLength(1);
    expect(short.fetched).toHaveLength(0);
  });

  it("any click, tap, key, wheel or scroll skips it; then it stops listening", () => {
    const r = run();
    expect([...r.listeners.keys()].sort()).toEqual([
      "keydown",
      "pointerdown",
      "scroll",
      "touchmove",
      "wheel",
    ]);
    r.listeners.get("keydown")!();
    expect(r.state()).toBe("done");
    expect(typeof (r.window.__intro as { skippedAt?: number }).skippedAt).toBe("number");
    expect(r.listeners.size).toBe(0);
  });

  it("ends by itself at its end time", () => {
    const r = run();
    r.attrs.set("data-intro-fx", "worker"); // the engine took the stage
    expect(r.timers.map((t) => t.ms)).toEqual([INTRO_TIMES.full.fallback.wide, INTRO_TIMES.full.wide]);
    r.timers[0]!.fn();
    expect(r.state()).toBe("play"); // the engine has it: the fallback end does nothing
    r.timers[1]!.fn();
    expect(r.state()).toBe("ended");
    expect(r.listeners.size).toBe(0);
  });

  it("ends when the CSS fallback ends if the engine never arrived (blocked or failed)", () => {
    const r = run({ phone: true });
    expect(r.timers[0]!.ms).toBe(INTRO_TIMES.full.fallback.phone);
    r.timers[0]!.fn();
    expect(r.state()).toBe("ended");
  });

  it("a skip is never overwritten by the end timer", () => {
    const r = run();
    (r.window.__intro as { skip: () => void }).skip();
    r.timers.forEach((t) => t.fn());
    expect(r.state()).toBe("done");
  });

  it("stays small (it is in every page's HTML, twice)", () => {
    expect(INTRO_SCRIPT.length).toBeLessThan(2000);
  });
});
