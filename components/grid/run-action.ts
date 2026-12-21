import type { useRouter } from "next/navigation";
import { unlock } from "@/lib/achievements";
import { track } from "@/lib/analytics";
import { copyText } from "@/lib/clipboard";
import { CURSOR_CONFIRM, cursorStyle, setCursorStyle, toggledCursorStyle } from "@/lib/cursor/prefs";
import { replayIntro } from "@/lib/intro/replay";
import { toast } from "@/lib/toast";
import { openArcade } from "@/lib/arcade/events";
import { ACT_EVENT } from "@/lib/grid/events";
import type { PaletteAction } from "@/components/palette/commands";
import { openCollection } from "@/lib/achievements";
import { openAmbient } from "@/lib/ambient";

/** Carries out a command from the Omnibar (route, external link, download, call, copy, or an app event). */
export async function runAction(action: PaletteAction, router: ReturnType<typeof useRouter>) {
  unlock("omnibar");
  switch (action.type) {
    case "route":
      router.push(action.href);
      break;
    case "external":
      if (action.event) track(action.event);
      window.open(action.href, "_blank", "noopener,noreferrer");
      break;
    case "download": {
      if (action.event) track(action.event);
      const a = document.createElement("a");
      a.href = action.href;
      a.download = action.filename ?? "";
      document.body.appendChild(a);
      a.click();
      a.remove();
      break;
    }
    case "walkthrough":
      window.dispatchEvent(
        new CustomEvent(ACT_EVENT, {
          detail: {
            part: {
              kind: "demo",
              slug: action.slug,
              name: action.name,
              beat: null,
              label: `${action.name} on the Work stage`,
            },
            manual: true,
          },
        }),
      );
      break;
    case "tel":
      window.location.assign(action.href);
      break;
    case "copy": {
      const ok = await copyText(action.text);
      if (ok) {
        if (action.event) track(action.event);
        toast.success(`${action.label} copied`);
      } else {
        toast.error(`Couldn't copy — ${action.text}`);
      }
      break;
    }
    case "arcade":
      openArcade(action.game);
      break;
    case "event":
      if (action.name === "toggle-cursor") {
        const next = toggledCursorStyle(cursorStyle());
        setCursorStyle(next);
        toast.success(CURSOR_CONFIRM[next]);
        break;
      }
      if (action.name === "open-collection") {
        openCollection();
        break;
      }
      if (action.name === "open-ambient") {
        openAmbient();
        break;
      }
      if (action.name === "replay-intro") {
        if (!replayIntro()) toast.info("The intro stays off while your device asks for reduced motion.");
        break;
      }
      window.dispatchEvent(new Event(`app:${action.name}`));
      break;
  }
}
