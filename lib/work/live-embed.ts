import { embedFor } from "@/lib/security/embeds";

/**
 * A project's live site in a frame, in place. Nothing is requested from that site until this runs (the visitor
 * clicked "Launch live site", or its scene became active on a desktop: ShowcaseController). Only origins listed in
 * lib/security/embeds.ts (the CSP's frame-src) are accepted, each with its own sandbox; the frame sends no referrer.
 *
 * With `chip`, a clear shield lies over the frame: the wheel and trackpad still scroll the page (the pinned Work stage
 * never traps scrolling), and the chip says what this is. A click on it hands the frame over ("take control");
 * `shieldLiveEmbed` puts it back (Esc, leaving the scene).
 */
export function launchLiveEmbed(slot: HTMLElement, src: string, title: string, chip?: string): boolean {
  const embed = embedFor(src);
  if (!embed) return false;
  if (slot.querySelector("iframe")) {
    slot.hidden = false;
    return true;
  }
  const frame = document.createElement("iframe");
  frame.src = src;
  frame.title = title;
  frame.loading = "lazy";
  frame.setAttribute("sandbox", embed.sandbox);
  frame.setAttribute("allow", "fullscreen");
  frame.referrerPolicy = "no-referrer";
  frame.className = "absolute inset-0 size-full border-0";
  slot.appendChild(frame);
  if (chip) {
    const shield = document.createElement("button");
    shield.type = "button";
    shield.dataset.liveShield = "";
    shield.className = "live-shield";
    const label = document.createElement("span");
    label.className = "live-chip";
    label.textContent = chip;
    shield.appendChild(label);
    shield.addEventListener("click", () => {
      shield.hidden = true;
      frame.focus();
    });
    slot.appendChild(shield);
    // the pointer leaving the site gives the page back its scroll
    slot.addEventListener("pointerleave", () => shieldLiveEmbed(slot));
  }
  slot.hidden = false;
  return true;
}

/** Puts the shield back over a live frame: the page scrolls again under the pointer. */
export function shieldLiveEmbed(slot: HTMLElement): void {
  const shield = slot.querySelector<HTMLElement>("[data-live-shield]");
  if (shield) shield.hidden = false;
}

/** Removes a live frame (its page, memory and connections go with it) and shows the captures again. */
export function unloadLiveEmbed(slot: HTMLElement): void {
  slot.querySelector("iframe")?.remove();
  slot.querySelector("[data-live-shield]")?.remove();
  slot.hidden = true;
}
