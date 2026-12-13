"use client";

import { useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { FIELD_READY, PIXEL_EVENT } from "@/lib/hero/events";
import { haptic } from "@/lib/haptics";

export function PortraitFrame({ name }: { name: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [pinned, setPinned] = useState(false);
  const counted = useRef(false);

  const send = (on: boolean, via?: "hover" | "focus" | "tap") => {
    const el = ref.current;
    if (!el) return;
    if (on && via && !counted.current) {
      counted.current = true;
      track("portrait_reveal", { via });
    }
    if (el.hasAttribute(FIELD_READY)) {
      window.dispatchEvent(new CustomEvent(PIXEL_EVENT, { detail: { on } }));
    } else {
      el.toggleAttribute("data-pixel", on);
    }
  };

  const lens = (x: number | null, y = 0) => {
    const el = ref.current;
    if (!el) return;
    if (x === null) {
      el.style.removeProperty("--lens-x");
      el.style.removeProperty("--lens-y");
      return;
    }
    el.style.setProperty("--lens-x", `${x}px`);
    el.style.setProperty("--lens-y", `${y}px`);
  };

  return (
    <button
      ref={ref}
      type="button"
      data-portrait-frame=""
      data-cursor-label="Pixelate"
      aria-pressed={pinned}
      aria-label={`${name}: pixelate the photo`}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") send(true, "hover");
      }}
      onPointerMove={(e) => lens(e.nativeEvent.offsetX, e.nativeEvent.offsetY)}
      onPointerLeave={(e) => {
        lens(null);
        if (e.pointerType === "mouse" && !pinned) send(false);
      }}
      onFocus={(e) => {
        if (e.currentTarget.matches(":focus-visible")) send(true, "focus");
      }}
      onBlur={() => {
        setPinned(false);
        send(false);
      }}
      onClick={() => {
        const next = !pinned;
        setPinned(next);
        haptic(10);
        send(next, "tap");
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setPinned(false);
          send(false);
        }
      }}
      className="portrait-frame group relative block aspect-[4/5] w-full cursor-pointer overflow-hidden rounded-panel"
    >
      <picture>
        <source
          type="image/avif"
          srcSet="/media/portrait/photo-1x.avif 240w, /media/portrait/photo-2x.avif 480w"
          sizes="(min-width: 1024px) 360px, 72vw"
        />
        <img
          src="/media/portrait/photo-2x.webp"
          srcSet="/media/portrait/photo-1x.webp 240w, /media/portrait/photo-2x.webp 480w"
          sizes="(min-width: 1024px) 360px, 72vw"
          width={480}
          height={600}
          alt={name}
          fetchPriority="high"
          decoding="async"
          className="portrait-photo absolute inset-0 size-full object-cover"
        />
      </picture>
      <img
        src="/media/portrait/pixel-64.png"
        width={257}
        height={321}
        alt=""
        aria-hidden="true"
        loading="lazy"
        className="portrait-static absolute inset-0 size-full object-contain [image-rendering:pixelated]"
      />
    </button>
  );
}
