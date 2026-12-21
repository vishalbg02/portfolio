"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { motionAllowed } from "@/lib/prefs";

const HeroField = dynamic(() => import("./HeroField"), { ssr: false });
const AFTER_INTRO_MS = 700;

const introPlaying = () => {
  const state = document.documentElement.dataset.intro;
  return state === "play" || state === "short";
};

export function HeroFieldLoader() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!motionAllowed()) return;
    const n = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (n.connection?.saveData) return;
    let id = 0;
    let t = 0;
    const go = () => setOn(true);
    const schedule = () => {
      if (typeof window.requestIdleCallback === "function")
        id = window.requestIdleCallback(go, { timeout: 1200 });
      else t = window.setTimeout(go, 600);
    };
    const mo = new MutationObserver(() => {
      if (introPlaying()) return;
      mo.disconnect();
      t = window.setTimeout(schedule, AFTER_INTRO_MS);
    });
    if (introPlaying())
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-intro"] });
    else schedule();
    return () => {
      mo.disconnect();
      if (id) window.cancelIdleCallback(id);
      window.clearTimeout(t);
    };
  }, []);
  return on ? <HeroField /> : null;
}
