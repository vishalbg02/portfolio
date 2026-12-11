"use client";

import { useEffect, useRef } from "react";
import { classify, corners, restCorners, snap, tooBig, type Corners, type Over } from "@/lib/cursor/geometry";
import { subscribePointer, type PointerState } from "@/lib/pointer/loop";

const EASE = 0.35;

/**
 * The signature cursor (fine pointer, motion allowed, not forced colours, not "classic"; see CursorHost): an 8 px
 * square on the 4 px grid and four corners trailing it. Over anything you can press, the corners snap to its edges as
 * brackets, with a mono chip when it says data-cursor="open | play | drag | copy | ask". Over reading text the square
 * becomes a caret as tall as the line; a press bursts into five squares; a drag target shows a grip. Over a text field
 * it steps aside for the I-beam, and over an embedded page for that page's own cursor. Transforms and opacity only.
 * docs/CURSOR.md.
 */
export default function SignatureCursor() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = root.current;
    if (!box) return;
    const html = document.documentElement;
    const dot = box.querySelector<HTMLElement>(".sc-dot")!;
    const cs = [...box.querySelectorAll<HTMLElement>(".sc-c")];
    const chip = box.querySelector<HTMLElement>(".sc-chip")!;
    const burst = box.querySelector<HTMLElement>(".sc-burst")!;
    const lineHeights = new WeakMap<Element, number>();

    let lastTarget: Element | null = null;
    let over: Over = { kind: "none" };
    let px = 0;
    let py = 0;
    let shown = false;
    let wasPressed = false;
    let raf = 0;
    // current and wanted corner positions
    const cur: Corners = restCorners(0, 0);
    let goal: Corners = restCorners(0, 0);

    const lineHeight = (el: Element) => {
      let h = lineHeights.get(el);
      if (h === undefined) {
        const s = getComputedStyle(el);
        h = parseFloat(s.lineHeight) || parseFloat(s.fontSize) * 1.4 || 16;
        lineHeights.set(el, h);
      }
      return h;
    };

    const setState = (state: string, label = "") => {
      if (box.dataset.state !== state) box.dataset.state = state;
      if ((box.dataset.label ?? "") !== label) {
        box.dataset.label = label;
        chip.textContent = label;
      }
    };

    const aim = () => {
      if (over.kind === "target") {
        const r = over.el.getBoundingClientRect();
        if (r.width && !tooBig(r, innerWidth, innerHeight)) {
          goal = corners(r);
          return true;
        }
      }
      goal = restCorners(px, py);
      return false;
    };

    const draw = () => {
      raf = 0;
      let moving = false;
      for (let i = 0; i < 4; i++) {
        const c = cur[i]!;
        const g = goal[i]!;
        c[0] += (g[0] - c[0]) * EASE;
        c[1] += (g[1] - c[1]) * EASE;
        if (Math.abs(g[0] - c[0]) < 0.3 && Math.abs(g[1] - c[1]) < 0.3) {
          c[0] = g[0];
          c[1] = g[1];
        } else moving = true;
        cs[i]!.style.transform = `translate3d(${c[0].toFixed(1)}px, ${c[1].toFixed(1)}px, 0)`;
      }
      // the chip hangs off the lower-right corner
      chip.style.transform = `translate3d(${(cur[3][0] + 8).toFixed(1)}px, ${(cur[3][1] + 8).toFixed(1)}px, 0)`;
      if (moving) raf = requestAnimationFrame(draw);
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };

    const hide = () => {
      if (!shown) return;
      shown = false;
      box.style.opacity = "0";
      delete html.dataset.pointer;
    };

    const update = (s: PointerState) => {
      if (s.type === "touch") return hide();
      px = s.x;
      py = s.y;
      if (s.target !== lastTarget) {
        lastTarget = s.target;
        over = classify(s.target);
      }
      if (over.kind === "field" || over.kind === "frame") {
        setState("away");
        box.style.opacity = "0";
        shown = false;
        html.dataset.pointer = "signature"; // the CSS keeps the I-beam on fields; an iframe draws its own
        return;
      }
      if (!shown) {
        shown = true;
        box.style.opacity = "1";
        html.dataset.pointer = "signature";
        const rest = restCorners(px, py);
        for (let i = 0; i < 4; i++) cur[i] = [...rest[i]!] as [number, number];
      }

      const framed = aim();
      const label = over.kind === "target" ? (over.label ?? "") : "";
      if (label === "drag") setState(s.pressed ? "grabbing" : "drag", "");
      else if (over.kind === "prose") setState("prose");
      else setState(framed ? "target" : "none", framed || label ? label : "");

      const x = snap(px);
      const y = snap(py);
      if (over.kind === "prose") {
        const h = Math.round(lineHeight(over.el));
        dot.style.transform = `translate3d(${x - 4}px, ${y - h / 2}px, 0) scaleY(${(h / 8).toFixed(2)})`;
      } else dot.style.transform = `translate3d(${x - 4}px, ${y - 4}px, 0)`;

      if (s.pressed && !wasPressed) {
        burst.style.transform = `translate3d(${x - 4}px, ${y - 4}px, 0)`;
        burst.classList.remove("on");
        void burst.offsetWidth; // restart the animation
        burst.classList.add("on");
      }
      wasPressed = s.pressed;
      kick();
    };

    const unsub = subscribePointer(update);
    // brackets stay on their target while the page scrolls under a still pointer
    const onScroll = () => {
      if (shown && over.kind === "target") {
        aim();
        kick();
      }
    };
    const onLeave = (e: MouseEvent) => {
      if (!e.relatedTarget) hide();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("mouseout", onLeave);
    window.addEventListener("blur", hide);
    return () => {
      unsub();
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("mouseout", onLeave);
      window.removeEventListener("blur", hide);
      cancelAnimationFrame(raf);
      delete html.dataset.pointer;
    };
  }, []);

  return (
    <div
      ref={root}
      aria-hidden="true"
      data-testid="signature-cursor"
      data-state="none"
      data-label=""
      className="sc"
      style={{ opacity: 0 }}
    >
      <i className="sc-c" />
      <i className="sc-c" />
      <i className="sc-c" />
      <i className="sc-c" />
      <i className="sc-dot" />
      <i className="sc-burst" />
      <span className="sc-chip" />
    </div>
  );
}
