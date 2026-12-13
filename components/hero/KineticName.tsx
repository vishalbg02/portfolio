"use client";

import { useEffect, useRef } from "react";
import { motionAllowed } from "@/lib/prefs";

const GLYPHS = "01<>/{}[]#$%&*+=~;:_|\\^";
const LETTER_MS = 55;
const SPIN_MS = 520;
const FRAME_MS = 40;

export function KineticName({ text }: { text: string }) {
  const box = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el || !motionAllowed()) return;
    const html = document.documentElement;
    const spans = Array.from(el.querySelectorAll<HTMLSpanElement>("[data-ch]"));
    let raf = 0;
    let started = false;

    const run = () => {
      if (started) return;
      started = true;
      for (const s of spans) {
        const w = s.getBoundingClientRect().width;
        s.style.width = `${w}px`;
      }
      const t0 = performance.now();
      let lastFrame = 0;
      const tick = (now: number) => {
        let done = true;
        if (now - lastFrame >= FRAME_MS) {
          lastFrame = now;
          spans.forEach((s, i) => {
            const final = s.dataset.ch!;
            if (final === " ") return;
            const end = i * LETTER_MS + SPIN_MS;
            const t = now - t0;
            if (t >= end) {
              if (s.textContent !== final) s.textContent = final;
              s.removeAttribute("data-spin");
              return;
            }
            done = false;
            s.setAttribute("data-spin", "");
            s.textContent = GLYPHS[Math.floor(Math.random() * GLYPHS.length)]!;
          });
        } else done = false;
        if (!done) raf = requestAnimationFrame(tick);
        else spans.forEach((s) => (s.style.width = ""));
      };
      raf = requestAnimationFrame(tick);
    };

    const covered = () => {
      const s = html.getAttribute("data-intro");
      return s === "play" || s === "short";
    };
    if (!covered()) {
      if (window.scrollY < 40) run();
      return () => cancelAnimationFrame(raf);
    }
    const mo = new MutationObserver(() => {
      if (!covered()) {
        mo.disconnect();
        run();
      }
    });
    mo.observe(html, { attributes: true, attributeFilter: ["data-intro"] });
    return () => {
      mo.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <>
      <span className="sr-only">{text}</span>
      <span ref={box} aria-hidden="true" className="kinetic-name">
        {Array.from(text).map((ch, i) => (
          <span key={i} data-ch={ch} className="kinetic-ch">
            {ch}
          </span>
        ))}
      </span>
    </>
  );
}
