import type { IllustrationId } from "@/lib/content/scene-schema";
import { GoldenVerdictBeat } from "./GoldenVerdictBeat";
import { LanSymphonyBeat } from "./LanSymphonyBeat";
import { LanSimLoader } from "./LanSimLoader";

/**
 * The code-drawn beats (Golden Verdict's private dashboards, LanSymphony's protocol). Server-rendered, no JS, except
 * "ls-sim": LanSymphony's protocol to play with, a small client island loaded when near.
 */
export function Illustration({ id }: { id: IllustrationId }) {
  if (id === "gv-track") return <GoldenVerdictBeat />;
  // the interactive protocol (client, loaded when near), drawn as the still discovery picture until then
  if (id === "ls-sim")
    return (
      <LanSimLoader>
        <LanSymphonyBeat id="ls-discover" />
      </LanSimLoader>
    );
  return <LanSymphonyBeat id={id} />;
}
