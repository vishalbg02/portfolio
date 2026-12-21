import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  FIELD,
  PRESSABLE,
  PROSE,
  TAGGED,
  classify,
  labelFor,
  modeFor,
  type Over,
} from "@/lib/cursor/machine";
import {
  DRAG_SPRING,
  MAGNET_MAX,
  MAX_STRETCH,
  RING_SPRING,
  magnet,
  spring,
  stepSpring,
  stretch,
  tooBig,
} from "@/lib/cursor/physics";
import { parseCursorStyle, toggledCursorStyle } from "@/lib/cursor/styles";
import { REACH, eyeOffset } from "@/lib/grid/look";
import { run } from "@/lib/terminal/commands";

type Node = {
  tagName: string;
  attrs: Record<string, string>;
  parent: Node | null;
  disabled?: boolean;
};

const FIELD_TYPES_OFF = ["button", "submit", "reset", "checkbox", "radio", "range", "color", "file"];
const ROLES = ["button", "tab", "option", "menuitem", "switch", "radio"];

const test1 = (n: Node, sel: string): boolean => {
  const tag = n.tagName.toLowerCase();
  const has = (a: string) => a in n.attrs;
  switch (sel) {
    case FIELD:
      return (
        (tag === "input" && !FIELD_TYPES_OFF.includes(n.attrs.type ?? "text")) ||
        tag === "textarea" ||
        tag === "select" ||
        n.attrs.contenteditable === "" ||
        n.attrs.contenteditable === "true"
      );
    case PRESSABLE:
      return (
        (tag === "a" && has("href")) ||
        tag === "button" ||
        tag === "summary" ||
        tag === "label" ||
        ROLES.includes(n.attrs.role ?? "") ||
        (tag === "input" && FIELD_TYPES_OFF.slice(0, 6).includes(n.attrs.type ?? ""))
      );
    case PROSE:
      return [
        "p",
        "li",
        "h1",
        "h2",
        "h3",
        "h4",
        "h5",
        "blockquote",
        "dd",
        "dt",
        "figcaption",
        "pre",
        "td",
        "th",
      ].includes(tag);
    case TAGGED:
      return ["data-cursor", "data-cursor-label", "data-cursor-hide", "data-cursor-magnetic"].some(has);
    case "[data-cursor-hide]":
      return has("data-cursor-hide");
    case "[aria-busy=true]":
      return n.attrs["aria-busy"] === "true";
    case "a[href]":
      return tag === "a" && has("href");
    default:
      throw new Error(`unexpected selector ${sel}`);
  }
};

function node(
  tagName: string,
  attrs: Record<string, string> = {},
  parent: Node | null = null,
  disabled?: boolean,
) {
  const n: Node = { tagName: tagName.toUpperCase(), attrs, parent, disabled };
  const el = n as unknown as Record<string, unknown>;
  el.closest = (sel: string) => {
    for (let at: Node | null = n; at; at = at.parent) if (test1(at, sel)) return at;
    return null;
  };
  el.matches = (sel: string) => test1(n, sel);
  el.contains = (other: Node) => {
    for (let at: Node | null = other; at; at = at.parent) if (at === n) return true;
    return false;
  };
  el.getAttribute = (a: string) => n.attrs[a] ?? null;
  el.dataset = new Proxy(
    {},
    {
      get: (_, k) =>
        typeof k === "string"
          ? n.attrs[`data-${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`]
          : undefined,
    },
  );
  return n as unknown as Element & Node;
}

describe("what the pointer is over", () => {
  it("nothing, an iframe, a field, a hidden zone and selected text all hand back the native cursor", () => {
    expect(classify(null).kind).toBe("none");
    expect(classify(node("iframe"))).toEqual({ kind: "native", why: "frame" });
    expect(classify(node("input", { type: "email" }))).toEqual({ kind: "native", why: "field" });
    expect(classify(node("textarea"))).toEqual({ kind: "native", why: "field" });
    expect(classify(node("select"))).toEqual({ kind: "native", why: "field" });
    const zone = node("div", { "data-cursor-hide": "" });
    expect(classify(node("button", {}, zone))).toEqual({ kind: "native", why: "hide" });
    const p = node("p");
    expect(classify(p, () => true)).toEqual({ kind: "native", why: "selection" });
  });

  it("a field wins over the link or button it sits in", () => {
    const link = node("a", { href: "/" });
    expect(classify(node("input", {}, link)).kind).toBe("native");
  });

  it("links get the arrow, buttons the frame, reading text the bar", () => {
    const a = node("a", { href: "/work" });
    expect(classify(node("span", {}, a))).toEqual({ kind: "link", el: a, label: "" });
    const b = node("button");
    expect(classify(b)).toEqual({ kind: "button", el: b, label: "" });
    for (const role of ["button", "tab", "switch"])
      expect(classify(node("div", { role })).kind).toBe("button");
    expect(classify(node("input", { type: "checkbox" })).kind).toBe("button");
    const p = node("p");
    expect(classify(node("em", {}, p))).toEqual({ kind: "text", el: p });
    expect(classify(node("div")).kind).toBe("none");
  });

  it("reads data-cursor and data-cursor-label; an unknown name is ignored", () => {
    const drag = node("div", { "data-cursor": "drag" });
    expect(classify(drag)).toEqual({ kind: "drag", el: drag, label: "Drag" });
    const play = node("div", { "data-cursor": "play", "data-cursor-label": "Try" });
    expect(classify(play)).toMatchObject({ kind: "play", label: "Try" });
    const copy = node("button", { "data-cursor": "copy" });
    expect(classify(copy)).toMatchObject({ kind: "copy", el: copy, label: "Copy" });
    const ask = node("button", { "data-cursor-label": "Ask GRID" });
    expect(classify(ask)).toEqual({ kind: "button", el: ask, label: "Ask GRID" });
    const labelled = node("a", { href: "/", "data-cursor-label": "Read" });
    expect(classify(labelled)).toMatchObject({ kind: "link", label: "Read" });
    expect(classify(node("div", { "data-cursor": "text" })).kind).toBe("text");
    expect(classify(node("div", { "data-cursor": "launch" })).kind).toBe("button");
  });

  it("a button inside a drag zone is still a button; a tag inside a link names the link", () => {
    const zone = node("div", { "data-cursor": "drag" });
    const inner = node("button", {}, zone);
    expect(classify(inner)).toMatchObject({ kind: "button", el: inner });
    const a = node("a", { href: "/" });
    const tag = node("span", { "data-cursor": "play" }, a);
    expect(classify(tag)).toMatchObject({ kind: "play", el: a });
  });

  it("disabled and busy controls say so", () => {
    expect(classify(node("button", {}, null, true)).kind).toBe("disabled");
    expect(classify(node("button", { "aria-disabled": "true" })).kind).toBe("disabled");
    const form = node("form", { "aria-busy": "true" });
    expect(classify(node("button", {}, form)).kind).toBe("busy");
    expect(classify(node("div", {}, form)).kind).toBe("busy");
  });
});

describe("cursor state machine", () => {
  const over = (kind: Over["kind"]): Over =>
    ({ kind, el: {} as Element, label: "Drag", why: "field" }) as unknown as Over;
  it("maps what it is over and the button to one mode", () => {
    expect(modeFor({ over: over("none"), pressed: false, inside: true })).toBe("default");
    expect(modeFor({ over: over("native"), pressed: false, inside: true })).toBe("native");
    expect(modeFor({ over: over("drag"), pressed: false, inside: true })).toBe("drag");
    expect(modeFor({ over: over("drag"), pressed: true, inside: true })).toBe("dragging");
    expect(modeFor({ over: over("link"), pressed: true, inside: true })).toBe("link");
    expect(modeFor({ over: over("busy"), pressed: false, inside: true })).toBe("busy");
    expect(modeFor({ over: over("link"), pressed: false, inside: false })).toBe("hidden");
  });

  it("shows labels only where a label belongs, and a flash beats them all", () => {
    expect(labelFor("drag", over("drag"), null)).toBe("Drag");
    expect(labelFor("text", over("text"), null)).toBe("");
    expect(labelFor("default", over("none"), "Copied ✓")).toBe("Copied ✓");
  });
});

describe("cursor physics", () => {
  it("the ring spring reaches the dot and stops, without overshooting far", () => {
    const s = spring(0, 0);
    let peak = 0;
    let settled = false;
    for (let i = 0; i < 120 && !settled; i++) {
      settled = stepSpring(s, 100, 0, 16, RING_SPRING);
      peak = Math.max(peak, s.x);
    }
    expect(settled).toBe(true);
    expect(s).toEqual({ x: 100, y: 0, vx: 0, vy: 0 });
    expect(peak).toBeLessThan(104);
  });

  it("a long frame is split up so it never explodes", () => {
    const s = spring(0, 0);
    stepSpring(s, 100, 0, 1000, RING_SPRING);
    expect(Math.abs(s.x - 100)).toBeLessThan(1);
  });

  it("the drag spring is looser: it lags and swings more", () => {
    const tight = spring(0, 0);
    const loose = spring(0, 0);
    stepSpring(tight, 100, 0, 48, RING_SPRING);
    stepSpring(loose, 100, 0, 48, DRAG_SPRING);
    expect(loose.x).toBeLessThan(tight.x);
  });

  it("stretches along the motion, capped, and not at all when still", () => {
    expect(stretch(0, 0)).toEqual({ angle: 0, scale: 1 });
    const right = stretch(2000, 0);
    expect(right.angle).toBe(0);
    expect(right.scale).toBeGreaterThan(1);
    expect(stretch(0, 1e6).scale).toBe(1 + MAX_STRETCH);
    expect(stretch(0, 1e6).angle).toBe(90);
  });

  it("the magnet leans toward the pointer, capped, and is zero at the centre", () => {
    const box = { left: 100, top: 100, width: 100, height: 40 };
    expect(magnet(150, 120, box)).toMatchObject({ x: 0, y: 0, cx: 150, cy: 120 });
    const m = magnet(160, 120, box);
    expect(m.x).toBeGreaterThan(0);
    expect(m.x).toBeLessThan(10);
    const far = magnet(1000, 1000, box);
    expect(Math.hypot(far.x, far.y)).toBeCloseTo(MAGNET_MAX);
  });

  it("a whole card or scene is too big to frame; a button is not", () => {
    expect(tooBig({ width: 120, height: 40 }, 1440, 900)).toBe(false);
    expect(tooBig({ width: 900, height: 600 }, 1440, 900)).toBe(true);
    expect(tooBig({ width: 1400, height: 40 }, 1440, 900)).toBe(true);
  });
});

describe("cursor styles", () => {
  it("parses the three styles and migrates the old two", () => {
    expect(parseCursorStyle("standard")).toBe("standard");
    expect(parseCursorStyle("minimal")).toBe("minimal");
    expect(parseCursorStyle("native")).toBe("native");
    expect(parseCursorStyle("signature")).toBe("standard");
    expect(parseCursorStyle("classic")).toBe("native");
    expect(parseCursorStyle("neon")).toBeNull();
    expect(parseCursorStyle(null)).toBeNull();
  });

  it("the palette toggle flips between the site cursor and the system one", () => {
    expect(toggledCursorStyle("standard")).toBe("native");
    expect(toggledCursorStyle("minimal")).toBe("native");
    expect(toggledCursorStyle("native")).toBe("standard");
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

describe("terminal: cursor standard | minimal | native", () => {
  it("asks the app to switch, takes the old words too, and explains itself without an argument", () => {
    expect(run("cursor native").action).toEqual({ type: "cursor", style: "native" });
    expect(run("cursor Minimal").action).toEqual({ type: "cursor", style: "minimal" });
    expect(run("cursor classic").action).toEqual({ type: "cursor", style: "native" });
    expect(run("cursor signature").action).toEqual({ type: "cursor", style: "standard" });
    const bare = run("cursor");
    expect(bare.action).toBeUndefined();
    expect(bare.lines[0]!.text).toContain("cursor standard | minimal | native");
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

describe("cursor preference", () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllGlobals());

  it("defaults to standard, is remembered across loads, and tells the page when it changes", async () => {
    const b = fakeBrowser();
    vi.doMock("@/lib/analytics", () => ({ track: vi.fn() }));
    let prefs = await import("@/lib/cursor/prefs");
    expect(prefs.cursorStyle()).toBe("standard");
    const seen = vi.fn();
    prefs.subscribeCursor(seen);
    prefs.setCursorStyle("native");
    expect(seen).toHaveBeenCalledTimes(1);
    expect(b.store.get(prefs.CURSOR_KEY)).toBe("native");
    const { track } = await import("@/lib/analytics");
    expect(track).toHaveBeenCalledWith("cursor_style", { style: "native" });
    vi.resetModules();
    prefs = await import("@/lib/cursor/prefs");
    expect(prefs.cursorStyle()).toBe("native");
  });

  it("with storage blocked it is standard, and a switch still holds for the visit", async () => {
    fakeBrowser(false);
    vi.doMock("@/lib/analytics", () => ({ track: vi.fn() }));
    const prefs = await import("@/lib/cursor/prefs");
    expect(prefs.readCursorPref()).toBe("standard");
    prefs.setCursorStyle("minimal");
    expect(prefs.cursorStyle()).toBe("minimal");
  });

  it("a visitor who chose the old classic cursor keeps the system pointer", async () => {
    const b = fakeBrowser();
    b.store.set("cursor:v1", "classic");
    vi.doMock("@/lib/analytics", () => ({ track: vi.fn() }));
    const prefs = await import("@/lib/cursor/prefs");
    expect(prefs.cursorStyle()).toBe("native");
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

  it("frame tickers run each frame until they say stop, alongside pointer subscribers", async () => {
    const b = fakeBrowser();
    const { requestTick, subscribePointer } = await import("@/lib/pointer/loop");
    const a = vi.fn();
    subscribePointer(a);
    let left = 3;
    const ticker = vi.fn(() => --left > 0);
    requestTick(ticker);
    b.fire("pointermove", { clientX: 1, clientY: 2, pointerType: "mouse", target: null });
    b.tick();
    expect(a).toHaveBeenCalledTimes(1);
    b.tick();
    b.tick();
    b.tick();
    expect(ticker).toHaveBeenCalledTimes(3);
    expect(a).toHaveBeenCalledTimes(1);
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
