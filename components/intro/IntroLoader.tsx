"use client";

import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";

const IntroEnhancer = dynamic(() => import("./IntroEnhancer"), { ssr: false });

/**
 * Tiny: when the opening sequence plays on this page (on load, or replayed in place), fetch the part of it that needs
 * JavaScript: analytics, GRID's greeting and the sound. The sequence itself never waits for this.
 * Each run (`html[data-intro-run]`, bumped by an in-page replay) gets a fresh enhancer.
 */
const subscribe = (fn: () => void) => {
  const mo = new MutationObserver(fn);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-intro-run"] });
  return () => mo.disconnect();
};
const run = () => {
  const d = document.documentElement;
  const state = d.dataset.intro;
  const played = d.dataset.introRun || (state && state !== "skip");
  return played ? (d.dataset.introRun ?? "0") : "";
};

export function IntroLoader() {
  // read in the browser (the server cannot know); "" during hydration, so nothing mismatches
  const id = useSyncExternalStore(subscribe, run, () => "");
  return id ? <IntroEnhancer key={id} /> : null;
}
