import { nearestIndex } from "@/lib/content/history-draw";
import { subscribePointer } from "@/lib/pointer/loop";
import type { SectionFx } from "./types";

/** How far either side of the graph's gutter the pointer still picks a lane, px. */
const MARGIN = 32;
const TIP_OFFSET = 18;
const DOT_TOP = 12;

/** The lane nearest to x, given the gutter's left edge and width and the number of lanes; null outside the gutter. */
export function laneAt(x: number, left: number, width: number, lanes: number): number | null {
  if (x < left - MARGIN || x > left + width + MARGIN) return null;
  const k = Math.floor(((x - left) / width) * lanes);
  return Math.min(lanes - 1, Math.max(0, k));
}

type Commit = { y: number; hash: string; role: string; period: string; details: HTMLDetailsElement | null };

/**
 * Experience: the lane nearest the pointer lights up (an accent overlay's opacity, styles/history.css), a marker
 * scrubs along that lane with the pointer, and a tooltip beside the pointer names the nearest commit: its hash, role
 * and dates. A click on the lane opens that role's details (GraphReveal). Positions are measured on entry, on resize
 * and when details open or close, never per frame.
 */
const experience: SectionFx = (git) => {
  const lanes = Number(getComputedStyle(git).getPropertyValue("--L")) || 1;
  const marker = document.createElement("span");
  marker.className = "exp-marker";
  marker.setAttribute("aria-hidden", "true");
  const host = git.parentElement ?? git;
  host.appendChild(marker);
  const tip = document.createElement("div");
  tip.className = "exp-tip";
  tip.setAttribute("aria-hidden", "true");
  document.body.appendChild(tip);

  let left = 0;
  let width = 0;
  let gitTop = 0;
  let gitLeft = 0;
  let commits: Commit[] = [];
  let shown = -1;
  let lastY: number | null = null;
  const measure = () => {
    const g = git.querySelector(".git-gutter")?.getBoundingClientRect();
    left = (g?.left ?? 0) + window.scrollX;
    width = g?.width ?? 0;
    const box = git.getBoundingClientRect();
    gitTop = box.top + window.scrollY;
    gitLeft = box.left + window.scrollX;
    commits = [...git.querySelectorAll<HTMLElement>(".g-commit")]
      .filter((el) => el.offsetHeight > 0)
      .map((el) => {
        const row = el.closest<HTMLElement>(".git-row");
        return {
          y: el.getBoundingClientRect().top + window.scrollY + DOT_TOP,
          hash: el.dataset.commit ?? "",
          role: row?.dataset.role ?? "",
          period: row?.dataset.period ?? "",
          details: row?.querySelector("details") ?? null,
        };
      });
    shown = -1;
    if (lastY !== null && tip.dataset.on !== undefined) pick(lastY);
  };

  const describe = (c: Commit) => {
    const hash = document.createElement("code");
    hash.textContent = c.hash;
    const when = document.createElement("span");
    when.textContent = ` · ${c.period}`;
    const more = document.createElement("span");
    more.textContent = c.details && !c.details.open ? " · click to expand" : "";
    tip.replaceChildren(hash, ` ${c.role}`, when, more);
  };

  const pick = (pageY: number) => {
    const i = nearestIndex(
      commits.map((c) => c.y),
      pageY,
    );
    if (i >= 0 && i !== shown) {
      describe(commits[i]!);
      shown = i;
    }
    return i;
  };
  measure();

  const hide = () => {
    if (git.dataset.hot !== undefined) delete git.dataset.hot;
    if (marker.dataset.on !== undefined) delete marker.dataset.on;
    if (tip.dataset.on !== undefined) delete tip.dataset.on;
    shown = -1;
    lastY = null;
  };

  const unsub = subscribePointer((s) => {
    if (s.type !== "mouse" || !width || !s.target || !git.contains(s.target)) return hide();
    const k = laneAt(s.x + window.scrollX, left, width, lanes);
    if (k === null) return hide();
    if (git.dataset.hot !== String(k)) git.dataset.hot = String(k);
    marker.dataset.on = "";
    const pageY = s.y + window.scrollY;
    const laneX = left - gitLeft + ((k + 0.5) / lanes) * width;
    marker.style.transform = `translate3d(${laneX}px, ${pageY - gitTop}px, 0)`;
    lastY = pageY;
    if (pick(pageY) < 0) return;
    tip.dataset.on = "";
    tip.style.transform = `translate3d(${s.x + TIP_OFFSET}px, ${s.y + TIP_OFFSET}px, 0)`;
  });

  const ro = new ResizeObserver(measure);
  ro.observe(git);
  const onToggle = () => measure();
  git.addEventListener("toggle", onToggle, true);
  window.addEventListener("resize", measure, { passive: true });
  return () => {
    unsub();
    ro.disconnect();
    git.removeEventListener("toggle", onToggle, true);
    window.removeEventListener("resize", measure);
    hide();
    marker.remove();
    tip.remove();
  };
};
export default experience;
