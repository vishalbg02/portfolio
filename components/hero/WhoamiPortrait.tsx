"use client";

import dynamic from "next/dynamic";
import { useId, useRef, useState, useSyncExternalStore } from "react";
import { track } from "@/lib/analytics";
import { useIdle } from "@/lib/hooks/use-idle";

const PixelPortrait = dynamic(() => import("@/components/portrait/PixelPortrait"), { ssr: false });

const noSubscription = () => () => {};
const wantsPhotoEarly = () =>
  !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

/**
 * The box the portrait is drawn in, CSS px (the button reserves it: w-32 h-40). 2 px per square: crisp on every
 * screen (3 + 1 device px on a 2× display), and small enough that card + console fit the 900 px-tall hero.
 */
const BOX = { w: 128, h: 160 };

/**
 * The whoami card's portrait: Vishal's photo as contribution squares (docs/PORTRAIT.md). Hover or keyboard focus
 * flips the squares away to show the real photo; a click or tap keeps it showing (aria-pressed), and a second one,
 * Esc or leaving puts the squares back. The squares are drawn on a canvas once the browser is idle; until then the box
 * shows empty squares (with JS off, a PNG of the portrait), so nothing ever moves.
 */
export function WhoamiPortrait() {
  const idle = useIdle();
  const [pinned, setPinned] = useState(false);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const pattern = useId();
  const reveal = pinned || hover || focus;
  // the photo is small (5–18 KB): fetch it once the page is idle so the reveal is instant, unless data is being saved
  const eager = useSyncExternalStore(noSubscription, wantsPhotoEarly, () => false);
  // counted once per page load: how the photo was first revealed (no personal data)
  const counted = useRef(false);
  const count = (via: "hover" | "focus" | "tap") => {
    if (counted.current) return;
    counted.current = true;
    track("portrait_reveal", { via });
  };

  return (
    <button
      type="button"
      aria-pressed={pinned}
      aria-label="Vishal B G, show photo"
      data-whoami-portrait=""
      data-revealed={reveal ? "true" : undefined}
      onClick={() => {
        if (!pinned) count("tap");
        setPinned(!pinned);
      }}
      onPointerEnter={(e) => {
        if (e.pointerType !== "mouse") return;
        count("hover");
        setHover(true);
      }}
      onPointerLeave={() => setHover(false)}
      onFocus={(e) => {
        if (!e.currentTarget.matches(":focus-visible")) return;
        count("focus");
        setFocus(true);
      }}
      onBlur={() => {
        setFocus(false);
        setPinned(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setPinned(false);
          setFocus(false);
        }
      }}
      className="relative grid h-40 w-32 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-sm bg-bg"
    >
      {/* empty contribution squares hold the place until the canvas draws (and stay with JS off) */}
      <svg aria-hidden="true" className="absolute inset-0 size-full">
        <defs>
          <pattern id={pattern} width="2" height="2" patternUnits="userSpaceOnUse">
            <rect width="1.5" height="1.5" fill="var(--grid-0)" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${pattern})`} />
      </svg>
      {/* with JavaScript off: the same portrait as a tiny PNG of squares (never fetched when JS runs) */}
      <noscript>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/media/portrait/pixel-64.png"
          alt="Vishal B G"
          className="absolute inset-0 size-full object-contain [image-rendering:pixelated]"
        />
      </noscript>
      {idle ? (
        <PixelPortrait
          size={64}
          width={BOX.w}
          height={BOX.h}
          reveal={reveal}
          prefetch={eager || hover || focus}
          label="Vishal B G"
          className="relative"
        />
      ) : null}
    </button>
  );
}
