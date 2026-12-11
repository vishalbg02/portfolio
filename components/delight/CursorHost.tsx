"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, useSyncExternalStore } from "react";
import { cursorStyle, subscribeCursor } from "@/lib/cursor/prefs";

const SignatureCursor = dynamic(() => import("./SignatureCursor"), { ssr: false });
const EyeFollow = dynamic(() => import("./EyeFollow"), { ssr: false });
const SectionFxHost = dynamic(() => import("@/components/fx/SectionFxHost"), { ssr: false });
const TapRipple = dynamic(() => import("./TapRipple"), { ssr: false });

const NONE = { fine: false, coarse: false, plain: false };

/**
 * Mounts the pointer layer only where it makes sense (docs/CURSOR.md), with motion allowed in every case:
 * - a mouse or pen with hover: GRID's eyes follow the pointer, and, with forced colours off, the section effects and
 *   the signature cursor (unless the visitor picked the classic cursor; the system cursor is the accessible one in
 *   high-contrast modes);
 * - a touch screen: the tap ripple.
 * Everywhere else their code is never fetched, and nothing hides the system cursor until the signature cursor is on
 * screen.
 */
export function CursorHost() {
  const [env, setEnv] = useState(NONE);
  const style = useSyncExternalStore(subscribeCursor, cursorStyle, () => "classic" as const);
  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine) and (hover: hover)");
    const coarse = window.matchMedia("(pointer: coarse)");
    const calm = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const forced = window.matchMedia("(forced-colors: active)");
    const all = [fine, coarse, calm, forced];
    const update = () =>
      setEnv(calm.matches ? { fine: fine.matches, coarse: coarse.matches, plain: !forced.matches } : NONE);
    update();
    for (const m of all) m.addEventListener("change", update);
    return () => {
      for (const m of all) m.removeEventListener("change", update);
    };
  }, []);
  return (
    <>
      {env.fine ? <EyeFollow /> : null}
      {env.fine && env.plain ? <SectionFxHost /> : null}
      {env.fine && env.plain && style === "signature" ? <SignatureCursor /> : null}
      {env.coarse ? <TapRipple /> : null}
    </>
  );
}
