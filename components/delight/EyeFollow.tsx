"use client";

import { useEffect } from "react";
import { lookAt, restEyes } from "@/lib/grid/look";
import { subscribePointer } from "@/lib/pointer/loop";

/**
 * GRID's eyes follow the pointer site-wide: the faces on the Omnibar (round button and pill) and in the dock look
 * toward it, like the big face in Meet GRID. Mouse or pen only, motion allowed (see CursorHost); it runs with the
 * classic cursor too. Renders nothing.
 */
/** The small faces that follow the pointer: the Omnibar's round button, its pill and the dock (`data-grid-face-home`). */
const FACES = ".omni-puck > .gf, [data-grid-face-home]";

export default function EyeFollow() {
  useEffect(() => {
    let faces: SVGElement[] = [];
    let found = 0;
    const unsub = subscribePointer((s) => {
      if (s.type === "touch") return;
      const now = performance.now();
      if (now - found > 1000) {
        faces = [...document.querySelectorAll<SVGElement>(FACES)];
        found = now;
      }
      lookAt(faces, s.x, s.y);
    });
    return () => {
      unsub();
      restEyes(document.querySelectorAll<SVGElement>(FACES));
    };
  }, []);
  return null;
}
