"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import type { SectionFx } from "./types";

/** Each section's effect, by the element it works on; its code is fetched only when that element comes near. */
const FX: { sel: string; load: () => Promise<{ default: SectionFx }> }[] = [
  { sel: "[data-whoami-portrait]", load: () => import("./hero") },
  { sel: "#work", load: () => import("./work") },
  { sel: "#experience .git", load: () => import("./experience") },
  { sel: "#stack", load: () => import("./stack") },
  { sel: "#github", load: () => import("./activity") },
  { sel: ".px-banner", load: () => import("./contact") },
  { sel: ".footer-mark", load: () => import("./footer") },
];

/**
 * The section effects (docs/CURSOR.md): one IntersectionObserver, 200 px ahead of the viewport, starts a section's
 * effect when the section comes near and stops it when it leaves. CursorHost mounts this only for a fine pointer with
 * motion allowed and forced colours off. Meet GRID's eyes and the 3D city's rising blocks live in their own
 * components; GRID's small faces follow the pointer through EyeFollow.
 */
export default function SectionFxHost() {
  const path = usePathname();
  useEffect(() => {
    const load = new Map<Element, () => Promise<{ default: SectionFx }>>();
    // a running effect's clean-up, or a number while its code loads (a newer number cancels an older load)
    const live = new Map<Element, (() => void) | number>();
    let ticket = 0;
    let gone = false;
    const stop = (el: Element) => {
      const v = live.get(el);
      if (typeof v === "function") v();
      live.delete(el);
    };
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const el = e.target as HTMLElement;
          if (!e.isIntersecting) {
            stop(el);
            continue;
          }
          if (live.has(el)) continue;
          const mine = ++ticket;
          live.set(el, mine);
          void load.get(el)!()
            .then((m) => {
              if (gone || live.get(el) !== mine) return;
              live.set(el, m.default(el));
            })
            .catch(() => live.delete(el)); // an effect that cannot load is simply not there
        }
      },
      { rootMargin: "200px" },
    );
    for (const f of FX)
      for (const el of document.querySelectorAll(f.sel)) {
        load.set(el, f.load);
        io.observe(el);
      }
    return () => {
      gone = true;
      io.disconnect();
      for (const el of [...live.keys()]) stop(el);
    };
  }, [path]);
  return null;
}
