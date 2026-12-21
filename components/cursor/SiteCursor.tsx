"use client";

import { useEffect, useRef } from "react";
import {
  classify,
  FRAMES,
  labelFor,
  modeFor,
  TAGGED,
  type CursorMode,
  type Over,
} from "@/lib/cursor/machine";
import {
  DRAG_SPRING,
  RING_PAD,
  RING_SPRING,
  magnet,
  spring,
  stepSpring,
  stretch,
  tooBig,
  type Box,
} from "@/lib/cursor/physics";
import type { CursorStyle } from "@/lib/cursor/prefs";
import { CURSOR_HOLD, CURSOR_SIGNAL, FLASH_MS, type CursorSignal } from "@/lib/cursor/signal";
import { pointerState, requestTick, subscribePointer, type PointerState } from "@/lib/pointer/loop";

const IDLE_MS = 2600;
const HOLD_MS = 700;
const RIPPLES = 3;
const NATIVE_ATTR = "data-cursor-native";

type Pinned = Box & { radius: number; scrollY: number };

const selectedUnder = (el: Element) => {
  const sel = document.getSelection();
  return !!sel && !sel.isCollapsed && sel.containsNode(el, true);
};

const pin = (el: Element): Pinned => {
  const r = el.getBoundingClientRect();
  const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
  return { left: r.left, top: r.top, width: r.width, height: r.height, radius, scrollY: window.scrollY };
};

const live = (p: Pinned): Box => ({ ...p, top: p.top - (window.scrollY - p.scrollY) });

const lineHeightOf = (el: Element) => {
  const s = getComputedStyle(el);
  return Math.round(parseFloat(s.lineHeight) || parseFloat(s.fontSize) * 1.4 || 18);
};

export default function SiteCursor({ look, plain }: { look: CursorStyle; plain: boolean }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = root.current;
    if (!box) return;
    const html = document.documentElement;
    const dotBox = box.querySelector<HTMLElement>(".cur-dotbox")!;
    const ringBox = box.querySelector<HTMLElement>(".cur-ringbox")!;
    const label = box.querySelector<HTMLElement>(".cur-label")!;
    const arc = box.querySelector<SVGCircleElement>(".cur-arc circle")!;
    const ripples = [...box.querySelectorAll<HTMLElement>(".cur-ripple")];
    const still = plain || look === "minimal";

    let over: Over = { kind: "none" };
    let target: Element | null = null;
    let mode: CursorMode = "hidden";
    let frame: Pinned | null = null;
    let pulled: { el: HTMLElement; at: Pinned } | null = null;
    let nativeEl: Element | null = null;
    let flash: string | null = null;
    let flashTimer = 0;
    let idleTimer = 0;
    let scrollTimer = 0;
    let holdAnim: Animation | null = null;
    let rippleAt = 0;
    let wasPressed = false;
    let inside = false;
    let settling = false;
    let x = -100;
    let y = -100;
    let last = 0;
    const ring = spring(x, y);

    const raise = () => {
      if (!box.isConnected || typeof box.showPopover !== "function") return;
      try {
        if (box.matches(":popover-open")) box.hidePopover();
        box.showPopover();
      } catch {}
    };

    const release = () => {
      if (!pulled) return;
      pulled.el.style.removeProperty("--cursor-pull-x");
      pulled.el.style.removeProperty("--cursor-pull-y");
      pulled = null;
    };

    const markNative = (el: Element | null) => {
      if (el === nativeEl) return;
      nativeEl?.removeAttribute(NATIVE_ATTR);
      nativeEl = el;
      nativeEl?.setAttribute(NATIVE_ATTR, "");
    };

    const cancelHold = () => {
      holdAnim?.cancel();
      holdAnim = null;
      box.removeAttribute("data-holding");
    };

    const writeLabel = () => {
      const text = labelFor(mode, over, flash);
      if (label.textContent !== text) label.textContent = text;
      box.toggleAttribute("data-labelled", text !== "");
      box.toggleAttribute("data-flash", flash !== null);
    };

    const applyMode = (next: CursorMode) => {
      if (next !== mode) {
        mode = next;
        box.dataset.mode = mode;
      }
      writeLabel();
    };

    const aim = () => {
      frame = null;
      box.removeAttribute("data-framed");
      if (still || !("el" in over)) return;
      if (FRAMES.has(mode)) {
        const f = pin(over.el);
        if (!tooBig(f, innerWidth, innerHeight)) {
          frame = f;
          box.setAttribute("data-framed", "");
          box.style.setProperty("--rw", `${Math.round(f.width + RING_PAD * 2)}px`);
          box.style.setProperty("--rh", `${Math.round(f.height + RING_PAD * 2)}px`);
          box.style.setProperty("--rr", `${Math.round(f.radius + RING_PAD)}px`);
        }
      }
      const magnetic = over.el.closest<HTMLElement>("[data-cursor-magnetic]");
      if (magnetic) pulled = { el: magnetic, at: frame && magnetic === over.el ? frame : pin(magnetic) };
    };

    const relabel = new MutationObserver(() => {
      if (target) retarget(target, wasPressed);
    });
    const retarget = (el: Element | null, pressed: boolean) => {
      target = el;
      over = classify(el, selectedUnder);
      relabel.disconnect();
      const tagged = el?.closest(TAGGED);
      if (tagged)
        relabel.observe(tagged, { attributes: true, attributeFilter: ["data-cursor-label", "data-cursor"] });
      markNative(over.kind === "native" && over.why === "selection" ? el : null);
      if (over.kind === "text") box.style.setProperty("--bar", `${lineHeightOf(over.el)}px`);
      release();
      applyMode(modeFor({ over, pressed, inside }));
      aim();
    };

    const ringGoal = () => {
      if (pulled) {
        const m = magnet(x, y, live(pulled.at));
        pulled.el.style.setProperty("--cursor-pull-x", `${m.x.toFixed(1)}px`);
        pulled.el.style.setProperty("--cursor-pull-y", `${m.y.toFixed(1)}px`);
      }
      if (!frame) return { gx: x, gy: y };
      const m = magnet(x, y, live(frame));
      const k = pulled ? 1 : 0.5;
      return { gx: m.cx + m.x * k, gy: m.cy + m.y * k };
    };

    const paint = (now: number) => {
      const dt = last ? Math.min(64, now - last) : 16;
      last = now;
      dotBox.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      const { gx, gy } = ringGoal();
      if (still) {
        ringBox.style.transform = `translate3d(${gx}px, ${gy}px, 0)`;
        return false;
      }
      const settled = stepSpring(ring, gx, gy, dt, mode === "dragging" ? DRAG_SPRING : RING_SPRING);
      const s = frame || mode === "text" ? { angle: 0, scale: 1 } : stretch(ring.vx, ring.vy);
      const at = `translate3d(${ring.x.toFixed(1)}px, ${ring.y.toFixed(1)}px, 0)`;
      ringBox.style.transform =
        s.scale === 1
          ? at
          : `${at} rotate(${s.angle.toFixed(1)}deg) scale(${s.scale.toFixed(3)}, ${(1 / Math.sqrt(s.scale)).toFixed(3)}) rotate(${(-s.angle).toFixed(1)}deg)`;
      return !settled;
    };

    const armIdle = () => {
      window.clearTimeout(idleTimer);
      if (still) return;
      idleTimer = window.setTimeout(() => {
        if (mode === "default") box.setAttribute("data-idle", "");
      }, IDLE_MS);
    };

    const tick = (now: number) => {
      const going = paint(now);
      if (!going) {
        settling = false;
        last = 0;
        armIdle();
      }
      return going;
    };

    const kick = () => {
      box.removeAttribute("data-idle");
      window.clearTimeout(idleTimer);
      if (settling) return;
      settling = true;
      requestTick(tick);
    };

    const ripple = () => {
      if (plain) return;
      const el = ripples[rippleAt++ % RIPPLES]!;
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      el.animate(
        [
          { opacity: 0.5, scale: "0.4" },
          { opacity: 0, scale: "1.6" },
        ],
        { duration: 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
    };

    const startHold = () => {
      const host = target?.closest<HTMLElement>("[data-cursor-hold]");
      if (!host || plain) return;
      box.setAttribute("data-holding", "");
      holdAnim = arc.animate([{ strokeDashoffset: "1" }, { strokeDashoffset: "0" }], {
        duration: HOLD_MS,
        easing: "linear",
        fill: "forwards",
      });
      holdAnim.onfinish = () => {
        if (!holdAnim) return;
        host.dispatchEvent(
          new CustomEvent(CURSOR_HOLD, { bubbles: true, detail: { name: host.dataset.cursorHold } }),
        );
        cancelHold();
        ripple();
      };
    };

    const hide = () => {
      inside = false;
      target = null;
      cancelHold();
      release();
      applyMode("hidden");
    };

    const onPointer = (s: PointerState) => {
      if (s.type === "touch") return hide();
      const first = !inside;
      inside = true;
      x = s.x;
      y = s.y;
      if (first) {
        ring.x = x;
        ring.y = y;
        html.dataset.pointer = "custom";
        raise();
      }
      if (s.target !== target || first) retarget(s.target, s.pressed);
      else applyMode(modeFor({ over, pressed: s.pressed, inside }));
      if (s.pressed && !wasPressed) {
        box.setAttribute("data-pressed", "");
        ripple();
        startHold();
      } else if (!s.pressed && wasPressed) {
        box.removeAttribute("data-pressed");
        cancelHold();
      }
      wasPressed = s.pressed;
      kick();
    };

    const onLeave = (e: MouseEvent) => {
      if (!e.relatedTarget) hide();
    };
    const onScroll = () => {
      if (!inside) return;
      if (frame || pulled) kick();
      window.clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(() => {
        if (!inside) return;
        retarget(document.elementFromPoint(x, y), pointerState().pressed);
        kick();
      }, 90);
    };
    const onSelection = () => {
      if (inside && target) retarget(target, pointerState().pressed);
    };
    const onSignal = (e: Event) => {
      const { flash: text, ms = FLASH_MS } = (e as CustomEvent<CursorSignal>).detail;
      flash = text;
      writeLabel();
      window.clearTimeout(flashTimer);
      flashTimer = window.setTimeout(() => {
        flash = null;
        writeLabel();
      }, ms);
    };
    const onToggle = (e: Event) => {
      if (e.target !== box && (e as ToggleEvent).newState === "open") raise();
    };

    box.dataset.mode = mode;
    const unsub = subscribePointer(onPointer);
    document.addEventListener("mouseout", onLeave);
    window.addEventListener("blur", hide);
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("selectionchange", onSelection);
    document.addEventListener("toggle", onToggle, true);
    window.addEventListener(CURSOR_SIGNAL, onSignal);
    return () => {
      unsub();
      document.removeEventListener("mouseout", onLeave);
      window.removeEventListener("blur", hide);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("selectionchange", onSelection);
      document.removeEventListener("toggle", onToggle, true);
      window.removeEventListener(CURSOR_SIGNAL, onSignal);
      window.clearTimeout(flashTimer);
      window.clearTimeout(idleTimer);
      relabel.disconnect();
      window.clearTimeout(scrollTimer);
      cancelHold();
      release();
      markNative(null);
      delete html.dataset.pointer;
    };
  }, [look, plain]);

  return (
    <div
      ref={root}
      popover="manual"
      aria-hidden="true"
      data-testid="site-cursor"
      data-look={plain ? "plain" : look}
      className="cur"
    >
      <div className="cur-ringbox">
        <div className="cur-ring">
          <svg className="cur-arc" viewBox="0 0 44 44" aria-hidden="true">
            <circle cx="22" cy="22" r="20" pathLength={1} />
          </svg>
        </div>
        <span className="cur-label" />
      </div>
      <div className="cur-dotbox">
        <div className="cur-dot" />
      </div>
      {Array.from({ length: RIPPLES }, (_, i) => (
        <i key={i} className="cur-ripple" />
      ))}
    </div>
  );
}
