import { router } from "expo-router";
import React from "react";
import { Pressable, View } from "react-native";
import { newest, nextClosest, unlockedCount } from "../../achievements/grid";
import { useAchievements } from "../../hooks/useAchievements";
import { P } from "../P";
import { BadgeCard } from "../badges/BadgeCard";
import { Chevron } from "../progress/parts";
import type { HintRef } from "../hints/hintController";

/** Spec 2.1: newest three unlocks, the count, and the next-closest badge. */
export const ProgressTabCard = ({
  targetRef,
}: {
  /** The Progress tour's achievements step (roadmap 9 ②) */
  targetRef?: HintRef;
}) => {
  const data = useAchievements();
  if (!data) return null;
  const { unlocked, total } = unlockedCount(data.states);
  const next = nextClosest(data.states);
  return (
    <Pressable
      ref={targetRef}
      accessibilityRole="button"
      onPress={() => router.push("/achievements")}
      className="flex-row items-center bg-[#2c2c2b] rounded-xl px-3 py-3 gap-3"
    >
      <View className="flex-row gap-1">
        {newest(data.states, 3).map(s => (
          <BadgeCard key={s.badge.id} state={s} size="thumb" width={32} />
        ))}
      </View>
      <View className="flex-1">
        <P
          className="text-[15px]"
          fontFamily="Rubik-Medium"
        >{`Achievements · ${unlocked} / ${total}`}</P>
        {next && (
          <>
            <P className="text-[13px] text-[#8e8e93] mt-0.5" numberOfLines={1}>
              {`Next: ${next.badge.name} · ${Math.round(next.progress * 100)}%`}
            </P>
            <View className="h-1.5 rounded-full bg-[#1c1c1e] mt-1.5 overflow-hidden">
              <View
                className="h-1.5"
                style={{ width: `${Math.round(next.progress * 100)}%`, backgroundColor: "#FFD60A" }}
              />
            </View>
          </>
        )}
      </View>
      <Chevron />
    </Pressable>
  );
};
