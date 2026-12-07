import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { byTier, isNew } from "../../achievements/grid";
import { loadAchievements } from "../../achievements/load";
import { TIER_NAME } from "../../achievements/tiers";
import type { BadgeState } from "../../achievements/types";
import { P } from "../P";
import { BadgeCard } from "../badges/BadgeCard";

/** The badges this workout unlocked, highest tier large; null while loading or when there are none. */
/**
 * `savedRpe` is the rating once it's written: the RPE is picked on this page, after the workout
 * finished, so Honest effort can only become new after that write. Re-runs when it changes.
 */
export const useWorkoutUnlocks = (workoutId: string, savedRpe: number | null) => {
  const [unlocks, setUnlocks] = useState<BadgeState[]>([]);
  useEffect(() => {
    let live = true;
    loadAchievements()
      .then(d => live && setUnlocks(byTier(d.states.filter(s => isNew(s, workoutId)))))
      .catch(e => console.warn("Finish page: achievements failed to load", e));
    return () => {
      live = false;
    };
  }, [workoutId, savedRpe]);
  return unlocks;
};

export const UnlockedSection = ({ unlocks }: { unlocks: BadgeState[] }) => {
  const [top, ...rest] = unlocks;
  return (
    <View className="gap-3">
      <View className="items-center bg-[#2c2c2b] rounded-xl py-4">
        <BadgeCard state={top} size="large" width={180} />
        <P className="text-[13px] text-[#8e8e93] mt-2 uppercase" style={{ letterSpacing: 0.8 }}>
          {`Unlocked · ${TIER_NAME[top.badge.tier]}`}
        </P>
      </View>
      {rest.map(s => (
        <View
          key={s.badge.id}
          className="flex-row items-center gap-3 bg-[#2c2c2b] rounded-xl px-3 py-2"
        >
          <BadgeCard state={s} size="thumb" width={32} />
          <P className="flex-1 text-[15px]" numberOfLines={1}>
            {s.badge.name}
          </P>
          <P className="text-[13px] text-[#8e8e93]">{TIER_NAME[s.badge.tier]}</P>
        </View>
      ))}
    </View>
  );
};
