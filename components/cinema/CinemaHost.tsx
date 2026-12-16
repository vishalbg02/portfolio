"use client";

import { useEffect } from "react";
import { motionAllowed } from "@/lib/prefs";

const SECTION_IDS = new Set(["work", "experience", "stack", "github", "now", "ask", "arcade", "contact"]);

function settleReveals() {
  const strip = (root: ParentNode) =>
    root.querySelectorAll("[data-reveal]").forEach((el) => el.removeAttribute("data-reveal"));
  strip(document);
  const mo = new MutationObserver((records) => {
    for (const r of records)
      for (const n of r.addedNodes) {
        if (!(n instanceof Element)) continue;
        n.removeAttribute("data-reveal");
        strip(n);
      }
  });
  mo.observe(document.body, { childList: true, subtree: true });
  return () => mo.disconnect();
}

function armReveals() {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.setAttribute("data-shown", "");
        io.unobserve(e.target);
      }
    },
    { rootMargin: "0px 0px -12% 0px", threshold: 0.08 },
  );
  const seen = new WeakSet<Element>();
  const take = (el: Element) => {
    if (seen.has(el)) return;
    seen.add(el);
    const r = el.getBoundingClientRect();
    if (r.top < innerHeight * 0.92) el.setAttribute("data-shown", "");
    else io.observe(el);
  };
  const scan = (root: ParentNode) => root.querySelectorAll("[data-reveal]:not([data-shown])").forEach(take);
  scan(document);
  document.documentElement.setAttribute("data-cine", "");
  let queued = false;
  const mo = new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      scan(document);
    });
  });
  mo.observe(document.body, { childList: true, subtree: true });
  return () => {
    io.disconnect();
    mo.disconnect();
  };
}

function armScenes() {
  const visible = new Map<Element, number>();
  let current: Element | null = null;
  const pick = () => {
    let best: Element | null = null;
    let bestDepth = -1;
    for (const [el, depth] of visible) {
      if (depth > bestDepth) {
        best = el;
        bestDepth = depth;
      }
    }
    if (!best || best === current) return;
    current = best;
    document.documentElement.setAttribute("data-scene", best.getAttribute("data-scene") ?? "hero");
    const anchor = best.closest("section[id]")?.id ?? best.id;
    const hash = SECTION_IDS.has(anchor) ? `#${anchor}` : "";
    if (location.pathname === "/" && location.hash !== hash) {
      history.replaceState(history.state, "", hash ? hash : location.pathname + location.search);
    }
  };
  const depthOf = (el: Element) => {
    let d = 0;
    for (let p = el.parentElement; p; p = p.parentElement) if (p.hasAttribute("data-scene")) d++;
    return d;
  };
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) visible.set(e.target, depthOf(e.target));
        else visible.delete(e.target);
      }
      pick();
    },
    { rootMargin: "-48% 0px -48% 0px" },
  );
  const watched = new WeakSet<Element>();
  const scan = () =>
    document.querySelectorAll("[data-scene]").forEach((el) => {
      if (watched.has(el)) return;
      watched.add(el);
      io.observe(el);
    });
  scan();
  const t = window.setInterval(scan, 2500);
  return () => {
    io.disconnect();
    window.clearInterval(t);
  };
}

function armLight(animate: boolean) {
  const root = document.documentElement;
  const lit = new Set<HTMLElement>();
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const el = e.target as HTMLElement;
      if (e.isIntersecting) lit.add(el);
      else lit.delete(el);
    }
  });
  const watched = new WeakSet<Element>();
  const scan = () =>
    document.querySelectorAll<HTMLElement>("[data-edge],[data-tilt]").forEach((el) => {
      if (watched.has(el)) return;
      watched.add(el);
      io.observe(el);
    });
  scan();
  const scanTimer = window.setInterval(scan, 2000);

  const coarse = matchMedia("(pointer: coarse)").matches;
  let x = innerWidth * 0.5;
  let y = innerHeight * 0.3;
  let dirty = true;
  let raf = 0;
  let frame = 0;

  const light = document.querySelector<HTMLElement>(".backdrop") ?? root;

  const paint = () => {
    light.style.setProperty("--mx", `${x.toFixed(0)}px`);
    light.style.setProperty("--my", `${y.toFixed(0)}px`);
    for (const el of lit) {
      if (!el.hasAttribute("data-edge")) continue;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--lx", `${(x - r.left).toFixed(0)}px`);
      el.style.setProperty("--ly", `${(y - r.top).toFixed(0)}px`);
    }
  };

  const drift = coarse && animate;
  const request = () => {
    if (!raf && !document.hidden) raf = requestAnimationFrame(tick);
  };
  const tick = (now: number) => {
    raf = 0;
    if (document.hidden) return;
    if (drift) {
      raf = requestAnimationFrame(tick);
      frame++;
      if (frame % 3) return;
      const s = now / 1000;
      x = innerWidth * (0.5 + 0.38 * Math.sin(s * 0.21));
      y = innerHeight * (0.45 + 0.32 * Math.sin(s * 0.13 + 1.3));
      dirty = true;
    }
    if (!dirty) return;
    dirty = false;
    paint();
  };

  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    x = e.clientX;
    y = e.clientY;
    dirty = true;
    request();
  };
  const onScroll = () => {
    dirty = true;
    request();
  };
  const onVisibility = () => request();

  const tiltOf = (t: EventTarget | null) =>
    t instanceof Element ? t.closest<HTMLElement>("[data-tilt]") : null;
  let tilted: HTMLElement | null = null;
  const onTilt = (e: PointerEvent) => {
    if (e.pointerType === "touch" || !animate) return;
    const el = tiltOf(e.target);
    if (tilted && tilted !== el) untilt();
    if (!el) return;
    tilted = el;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    const max = Number(el.dataset.tilt || 8);
    el.setAttribute("data-tilting", "");
    el.style.setProperty("--ry", `${((px - 0.5) * max * 2).toFixed(2)}deg`);
    el.style.setProperty("--rx", `${((0.5 - py) * max * 2).toFixed(2)}deg`);
  };
  const untilt = () => {
    if (!tilted) return;
    tilted.removeAttribute("data-tilting");
    tilted.style.setProperty("--rx", "0deg");
    tilted.style.setProperty("--ry", "0deg");
    tilted = null;
  };
  const onLeave = (e: PointerEvent) => {
    if (tilted && !(e.relatedTarget instanceof Node && tilted.contains(e.relatedTarget))) untilt();
  };

  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointermove", onTilt, { passive: true });
  window.addEventListener("pointerout", onLeave, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  request();
  return () => {
    cancelAnimationFrame(raf);
    io.disconnect();
    window.clearInterval(scanTimer);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointermove", onTilt);
    window.removeEventListener("pointerout", onLeave);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}

export default function CinemaHost() {
  useEffect(() => {
    const animate = motionAllowed();
    const offs: Array<() => void> = [
      animate ? armReveals() : settleReveals(),
      armScenes(),
      armLight(animate),
    ];
    let alive = true;

    const fine = matchMedia("(pointer: fine)").matches;
    if (animate && fine) {
      void import("lenis").then(({ default: Lenis }) => {
        if (!alive) return;
        const lenis = new Lenis({
          autoRaf: true,
          anchors: { offset: -64 },
          autoToggle: true,
          lerp: 0.11,
          stopInertiaOnNavigate: true,
          prevent: (node: HTMLElement) =>
            node instanceof Element &&
            node.matches('[role="dialog"], dialog, [data-scroll-native], [aria-modal="true"], textarea, pre'),
        });
        (window as Window & { __lenis?: unknown }).__lenis = lenis;
        const syncBeforeJump = (e: MouseEvent) => {
          const link = (e.target as Element | null)?.closest?.('a[href*="#"]');
          if (link && lenis.isScrolling !== "smooth" && Math.abs(lenis.animatedScroll - window.scrollY) > 1)
            lenis.reset();
        };
        document.addEventListener("click", syncBeforeJump, true);
        offs.push(() => {
          document.removeEventListener("click", syncBeforeJump, true);
          lenis.destroy();
        });
      });
    }

    return () => {
      alive = false;
      offs.forEach((f) => f());
      document.documentElement.removeAttribute("data-cine");
    };
  }, []);
  return null;
}
