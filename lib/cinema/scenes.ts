export const SCENE_EVENT = "app:scene";

export type SceneColors = { id: string; a: string; b: string };

export const SCENES: Record<string, { a: string; b: string; label: string }> = {
  hero: { a: "#b4ff39", b: "#2ee6ff", label: "Home" },
  work: { a: "#b4ff39", b: "#2ee6ff", label: "Work" },
  "golden-verdict": { a: "#ffbe4d", b: "#ff7a3d", label: "Golden Verdict" },
  talnio: { a: "#ff7a59", b: "#ff3d8b", label: "Talnio" },
  lansymphony: { a: "#6f8cff", b: "#2ee6ff", label: "LanSymphony" },
  "virtual-tour": { a: "#c78bff", b: "#6f8cff", label: "Virtual Tour" },
  experience: { a: "#2ee6ff", b: "#6f8cff", label: "Experience" },
  stack: { a: "#b4ff39", b: "#59f0c0", label: "Stack" },
  github: { a: "#59b52f", b: "#b4ff39", label: "Activity" },
  now: { a: "#59f0c0", b: "#2ee6ff", label: "Now" },
  ask: { a: "#2ee6ff", b: "#b4ff39", label: "Ask GRID" },
  arcade: { a: "#ff3d8b", b: "#ffbe4d", label: "Arcade" },
  contact: { a: "#b4ff39", b: "#2ee6ff", label: "Contact" },
};

export function sceneColors(id: string, el?: Element | null): SceneColors {
  const own = el?.getAttribute("data-accent");
  const own2 = el?.getAttribute("data-accent-2");
  const s = SCENES[id] ?? SCENES.hero!;
  return { id, a: own ?? s.a, b: own2 ?? own ?? s.b };
}

export function setScene(colors: SceneColors, root: HTMLElement = document.documentElement) {
  if (root.getAttribute("data-scene") === colors.id) return;
  root.setAttribute("data-scene", colors.id);
  if (root.getAttribute("data-theme") !== "dark") {
    root.style.removeProperty("--scene-accent");
    root.style.removeProperty("--scene-accent-2");
  } else {
    root.style.setProperty("--scene-accent", colors.a);
    root.style.setProperty("--scene-accent-2", colors.b);
  }
  window.dispatchEvent(new CustomEvent<SceneColors>(SCENE_EVENT, { detail: colors }));
}
