"use client";

import { useEffect } from "react";
import { ACH_EVENT, isShard, readUnlocked, unlock, type AchievementId } from "@/lib/achievements";
import { ACHIEVEMENTS } from "@/lib/achievement-info";
import { FINAL_REWARD, REWARDS, rewardLine, unlockedSkins } from "@/lib/collection";
import { applySkin, readSkin, subscribeSkin } from "@/lib/cursor/skin";
import { play } from "@/lib/sound";
import { toast } from "@/lib/toast";

function markShards() {
  const have = readUnlocked();
  for (const el of document.querySelectorAll<HTMLElement>("[data-shard]")) {
    const id = `shard-${el.dataset.shard}`;
    if (have.includes(id as AchievementId)) el.dataset.got = "true";
  }
}

function syncSkin() {
  const skin = readSkin();
  applySkin(unlockedSkins(readUnlocked()).includes(skin) ? skin : "classic");
}

export function CollectionHost() {
  useEffect(() => {
    markShards();
    syncSkin();
    const onFound = (e: Event) => {
      const { id, count } = (e as CustomEvent<{ id: AchievementId; count: number }>).detail ?? {};
      const a = ACHIEVEMENTS.find((x) => x.id === id);
      if (!a) return;
      play("tap");
      toast.success(`Found: ${a.label} (${count}/${ACHIEVEMENTS.length}). ${rewardLine(REWARDS[a.id])}`);
      if (count === ACHIEVEMENTS.length)
        window.setTimeout(() => toast.success(`${FINAL_REWARD.title}! ${FINAL_REWARD.body}`), 1600);
      markShards();
      syncSkin();
    };
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>("[data-shard]");
      if (!el) return;
      const id = `shard-${el.dataset.shard}`;
      if (!isShard(id)) return;
      if (!unlock(id)) toast.info("You already have this shard.");
    };
    const offSkin = subscribeSkin(syncSkin);
    window.addEventListener(ACH_EVENT, onFound);
    document.addEventListener("click", onClick);
    return () => {
      offSkin();
      window.removeEventListener(ACH_EVENT, onFound);
      document.removeEventListener("click", onClick);
    };
  }, []);
  return null;
}
