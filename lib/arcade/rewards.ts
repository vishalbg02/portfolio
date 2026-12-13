import { profile } from "@/content/profile";
import type { AchievementId } from "@/lib/achievements";

const award = (event: RegExp) => profile.recognition.find((r) => event.test(r.event));
const cosmo = award(/gamecraft/i);
const lan = award(/openbuild/i);

export const REWARDS: Partial<Record<AchievementId, string>> = {
  ...(cosmo
    ? {
        arcade: `Fun fact: he led the team behind CosmoStrike, the game the Konami code opens, which took ${cosmo.place} at ${cosmo.event} (${cosmo.date}).`,
      }
    : {}),
  highscore: `Hidden detail: he speaks ${profile.languages.slice(0, -1).join(", ")} and ${profile.languages.at(-1)}.`,
  ...(lan
    ? {
        packet: `Packet Router is inspired by LanSymphony, which took ${lan.place} at ${lan.event} (${[lan.date, lan.detail?.split(", ").at(-1)].filter(Boolean).join(", ")}).`,
      }
    : {}),
  ink: "Unlocked: the Ink theme, the whole site in black and white. It's in Settings now.",
};
