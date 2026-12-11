import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CORNER,
  FIELD,
  PAD,
  PROSE,
  TARGET,
  classify,
  corners,
  restCorners,
  snap,
  tooBig,
} from "@/lib/cursor/geometry";
import { REACH, eyeOffset } from "@/lib/grid/look";
import { run } from "@/lib/terminal/commands";

/** An element that answers `closest()` from a table: which of the cursor's selectors it sits inside. */
function el(opts: {
  tag?: string;
  in?: Partial<Record<"field" | "target" | "prose" | "tagged", object>>;
  cursor?: string;
}) {
  const self: Record<string, unknown> = { tagName: opts.tag ?? "DIV", dataset: { cursor: opts.cursor } };
  self.closest = (sel: string) => {
    if (sel === FIELD) return opts.in?.field ?? null;
    if (sel === TARGET) return opts.in?.target ?? null;
    if (sel === PROSE) return opts.in?.prose ?? null;
    if (sel === "[data-cursor]") return opts.in?.tagged ?? null;
    return null;
  };
  return self as unknown as Element;
}

describe("what the pointer is over", () => {
  it("nothing, an iframe, a field, a target with or without a label, reading text", () => {
    expect(classify(null).kind).toBe("none");
    expect(classify(el({ tag: "IFRAME" })).kind).toBe("frame");
    expect(classify(el({ in: { field: {} } })).kind).toBe("field");
    const button = {};
    expect(classify(el({ in: { target: button } }))).toEqual({ kind: "target", el: button, label: null });
    const tagged = { dataset: { cursor: "copy" } };
    expect(classify(el({ in: { target: tagged, tagged } }))).toEqual({
      kind: "target",
      el: tagged,
      label: "copy",
    });
    // an unknown label is no label
    const odd = { dataset: { cursor: "launch" } };
    expect(classify(el({ in: { target: odd, tagged: odd } }))).toMatchObject({ label: null });
    const p = {};
    expect(classify(el({ in: { prose: p } }))).toEqual({ kind: "prose", el: p });
  });

  it("a field wins over the button or link it sits in (the I-beam stays), and a target wins over prose", () => {
    expect(classify(el({ in: { field: {}, target: {} } })).kind).toBe("field");
    expect(classify(el({ in: { target: {}, prose: {} } })).kind).toBe("target");
  });

  it("the field selector keeps buttons, checkboxes and ranges out (they are pressed, not typed into)", () => {
    for (const t of ["button", "submit", "reset", "checkbox", "radio", "range"])
      expect(FIELD).toContain(`:not([type=${t}])`);
    for (const t of ["textarea", "select", "[contenteditable='true']"]) expect(FIELD).toContain(t);
  });
});

describe("bracket geometry", () => {
  it("frames a rect with the corners PAD outside it, each corner CORNER px", () => {
    const c = corners({ left: 100, top: 50, right: 220, bottom: 90 });
    expect(c[0]).toEqual([100 - PAD, 50 - PAD]);
    expect(c[1]).toEqual([220 + PAD - CORNER, 50 - PAD]);
    expect(c[2]).toEqual([100 - PAD, 90 + PAD - CORNER]);
    expect(c[3]).toEqual([220 + PAD - CORNER, 90 + PAD - CORNER]);
  });

  it("at rest the corners make a 16 px outline centred on the pointer", () => {
    const c = restCorners(200, 100);
    expect(c[0]).toEqual([192, 92]);
    expect(c[3][0] + CORNER - c[0][0]).toBe(16);
    expect(c[3][1] + CORNER - c[0][1]).toBe(16);
  });

  it("a whole card or scene is too big to bracket; a button is not", () => {
    expect(tooBig({ width: 120, height: 40 }, 1440, 900)).toBe(false);
    expect(tooBig({ width: 900, height: 600 }, 1440, 900)).toBe(true);
    expect(tooBig({ width: 1400, height: 40 }, 1440, 900)).toBe(true);
  });

  it("snaps to the 4 px grid", () => {
    expect([snap(0), snap(5), snap(6), snap(301)]).toEqual([0, 4, 8, 300]);
  });
});

describe("GRID's eyes", () => {
  const face = { left: 100, top: 100, width: 20, height: 20 };
  it("look toward the point, at most REACH face units, less when the point is close", () => {
    const far = eyeOffset(face, 1110, 110);
    expect(far.ex).toBeCloseTo(REACH);
    expect(far.ey).toBeCloseTo(0);
    const near = eyeOffset(face, 110 + 26, 110);
    expect(near.ex).toBeCloseTo(REACH * 0.1);
    const up = eyeOffset(face, 110, -2000);
    expect(up.ey).toBeCloseTo(-REACH);
    // on the face itself: no NaN
    expect(eyeOffset(face, 110, 110)).toEqual({ ex: 0, ey: 0 });
  });
});

describe("terminal: cursor classic | signature", () => {
  it("asks the app to switch, and explains itself without an argument", () => {
    expect(run("cursor classic").action).toEqual({ type: "cursor", style: "classic" });
    expect(run("cursor Signature").action).toEqual({ type: "cursor", style: "signature" });
    const bare = run("cursor");
    expect(bare.action).toBeUndefined();
    expect(bare.lines[0]!.text).toContain("cursor classic | signature");
  });
});

/** localStorage, events and rAF: enough browser for prefs and the pointer loop. */
function fakeBrowser(storage = true) {
  const store = new Map<string, string>();
  const listeners = new Map<string, Set<(e: Event) => void>>();
  const frames: Array<() => void> = [];
  const doc = {
    hidden: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    elementFromPoint: vi.fn(() => null),
  };
  const win: Record<string, unknown> = {
    addEventListener: (t: string, cb: (e: Event) => void) => {
      if (!listeners.has(t)) listeners.set(t, new Set());
      listeners.get(t)!.add(cb);
    },
    removeEventListener: (t: string, cb: (e: Event) => void) => void listeners.get(t)?.delete(cb),
    dispatchEvent: (e: Event) => {
      listeners.get(e.type)?.forEach((cb) => cb(e));
      return true;
    },
  };
  if (storage)
    win.localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
  else
    Object.defineProperty(win, "localStorage", {
      get() {
        throw new Error("blocked");
      },
    });
  vi.stubGlobal("window", win);
  vi.stubGlobal("document", doc);
  vi.stubGlobal("requestAnimationFrame", (cb: () => void) => frames.push(cb));
  vi.stubGlobal("cancelAnimationFrame", () => {});
  vi.stubGlobal("Element", class {});
  vi.stubGlobal(
    "CustomEvent",
    class {
      type: string;
      detail: unknown;
      constructor(type: string, init?: { detail?: unknown }) {
        this.type = type;
        this.detail = init?.detail;
      }
    },
  );
  const fire = (type: string, e: Partial<PointerEvent>) =>
    listeners.get(type)?.forEach((cb) => cb(e as Event));
  const tick = () => {
    const now = frames.splice(0);
    now.forEach((f) => f());
  };
  return { store, listeners, fire, tick, doc };
}

describe("classic cursor preference", () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllGlobals());

  it("defaults to signature, is remembered across loads, and tells the page when it changes", async () => {
    const b = fakeBrowser();
    vi.doMock("@/lib/analytics", () => ({ track: vi.fn() }));
    let prefs = await import("@/lib/cursor/prefs");
    expect(prefs.cursorStyle()).toBe("signature");
    const seen = vi.fn();
    prefs.subscribeCursor(seen);
    prefs.setCursorStyle("classic");
    expect(seen).toHaveBeenCalledTimes(1);
    expect(b.store.get(prefs.CURSOR_KEY)).toBe("classic");
    const { track } = await import("@/lib/analytics");
    expect(track).toHaveBeenCalledWith("cursor_classic", { on: true });
    // a new page load reads it back
    vi.resetModules();
    prefs = await import("@/lib/cursor/prefs");
    expect(prefs.cursorStyle()).toBe("classic");
  });

  it("with storage blocked it is signature, and a switch still holds for the visit", async () => {
    fakeBrowser(false);
    vi.doMock("@/lib/analytics", () => ({ track: vi.fn() }));
    const prefs = await import("@/lib/cursor/prefs");
    expect(prefs.readCursorPref()).toBe("signature");
    prefs.setCursorStyle("classic");
    expect(prefs.cursorStyle()).toBe("classic");
  });
});

describe("pointer loop", () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllGlobals());

  it("one listener for every subscriber, one call per frame with the latest state, gone with the last subscriber", async () => {
    const b = fakeBrowser();
    const { subscribePointer } = await import("@/lib/pointer/loop");
    const a = vi.fn();
    const c = vi.fn();
    const offA = subscribePointer(a);
    const offC = subscribePointer(c);
    expect(b.listeners.get("pointermove")?.size).toBe(1);
    b.fire("pointermove", { clientX: 10, clientY: 20, pointerType: "mouse", target: null });
    b.fire("pointermove", { clientX: 30, clientY: 40, pointerType: "mouse", target: null });
    b.tick();
    expect(a).toHaveBeenCalledTimes(1);
    expect(a.mock.calls[0]![0]).toMatchObject({ x: 30, y: 40, type: "mouse", pressed: false });
    expect(c).toHaveBeenCalledTimes(1);
    // nothing moved: no call
    b.tick();
    expect(a).toHaveBeenCalledTimes(1);
    // a press is part of the state
    b.fire("pointerdown", { clientX: 30, clientY: 40, pointerType: "mouse", target: null });
    b.tick();
    expect(a.mock.calls[1]![0].pressed).toBe(true);
    offA();
    expect(b.listeners.get("pointermove")?.size).toBe(1);
    offC();
    expect(b.listeners.get("pointermove")?.size ?? 0).toBe(0);
  });

  it("a subscriber that arrives under a still pointer hears where it is on the next frame", async () => {
    const b = fakeBrowser();
    const { subscribePointer } = await import("@/lib/pointer/loop");
    subscribePointer(() => {});
    b.fire("pointermove", { clientX: 5, clientY: 6, pointerType: "mouse", target: null });
    b.tick();
    const late = vi.fn();
    subscribePointer(late);
    expect(b.doc.elementFromPoint).toHaveBeenCalledWith(5, 6);
    b.tick();
    expect(late).toHaveBeenCalledWith(expect.objectContaining({ x: 5, y: 6 }));
  });

  it("a hidden tab gets no frames", async () => {
    const b = fakeBrowser();
    const { subscribePointer } = await import("@/lib/pointer/loop");
    const a = vi.fn();
    subscribePointer(a);
    b.doc.hidden = true;
    b.fire("pointermove", { clientX: 1, clientY: 2, pointerType: "mouse", target: null });
    b.tick();
    expect(a).not.toHaveBeenCalled();
  });
});
