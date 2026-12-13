"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, useSyncExternalStore } from "react";
import { cursorStyle, subscribeCursor, type CursorStyle } from "@/lib/cursor/prefs";
import { motionAllowed } from "@/lib/prefs";

const SiteCursor = dynamic(() => import("@/components/cursor/SiteCursor"), { ssr: false });
const EyeFollow = dynamic(() => import("./EyeFollow"), { ssr: false });
const SectionFxHost = dynamic(() => import("@/components/fx/SectionFxHost"), { ssr: false });
const TapRipple = dynamic(() => import("./TapRipple"), { ssr: false });
const WorkTilt = dynamic(() => import("@/components/cursor/WorkTilt"), { ssr: false });

type Env = { fine: boolean; coarse: boolean; forced: boolean; motion: boolean };
const NONE: Env = { fine: false, coarse: false, forced: true, motion: false };

export function CursorHost() {
  const [env, setEnv] = useState(NONE);
  const style = useSyncExternalStore<CursorStyle>(subscribeCursor, cursorStyle, () => "native");
  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine) and (hover: hover)");
    const coarse = window.matchMedia("(pointer: coarse)");
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const forced = window.matchMedia("(forced-colors: active)");
    const all = [fine, coarse, calm, forced];
    const update = () =>
      setEnv({ fine: fine.matches, coarse: coarse.matches, forced: forced.matches, motion: motionAllowed() });
    update();
    for (const m of all) m.addEventListener("change", update);
    return () => {
      for (const m of all) m.removeEventListener("change", update);
    };
  }, []);
  const lively = env.fine && env.motion;
  return (
    <>
      {lively ? <EyeFollow /> : null}
      {lively && !env.forced ? <WorkTilt /> : null}
      {lively && !env.forced ? <SectionFxHost /> : null}
      {env.fine && !env.forced && style !== "native" ? <SiteCursor look={style} plain={!env.motion} /> : null}
      {env.coarse && env.motion ? <TapRipple /> : null}
    </>
  );
}
