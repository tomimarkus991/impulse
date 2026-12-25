import { router } from "expo-router";
import React from "react";
import { Pressable, View } from "react-native";
import Animated, { Easing, FadeIn } from "react-native-reanimated";
import { useNextNudgeContext } from "../../hooks/useNextNudge";
import { FAMILY_LABEL } from "../../workout/progress/nextWorkout";
import { P } from "../P";
import { Icon } from "../ui/Icon";

/**
 * Over the calendar on a free day with a group behind: "Nothing planned today", opening the
 * Progress tab at the Next workout card.
 */
export const NextNudgeBanner = () => {
  const w = useNextNudgeContext()?.workout;
  if (!w) return null;
  const n = w.exercises.length;
  return (
    <Animated.View
      entering={FadeIn.duration(250).easing(Easing.out(Easing.cubic))}
      className="mx-4 mb-2"
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Nothing planned today. ${FAMILY_LABEL[w.family]} is behind. See the next workout`}
        onPress={() => router.navigate({ pathname: "/progress", params: { focus: "next" } })}
        className="flex-row items-center gap-2.5 rounded-xl bg-[#2c2c2b] px-3 py-2.5 active:opacity-70"
      >
        <View className="size-2 rounded-sm" style={{ backgroundColor: "#FF9F0A" }} />
        <View className="flex-1">
          <P className="text-[13px] text-[#f2f2f7]" fontFamily="Rubik-SemiBold">
            Nothing planned today
          </P>
          <P className="text-[12px] text-[#a1a1a6] mt-0.5" numberOfLines={1}>
            {`${FAMILY_LABEL[w.family]} is behind · ${
              n
                ? `${n} ${n === 1 ? "exercise" : "exercises"} ready`
                : `${w.routine?.title} covers it`
            }`}
          </P>
        </View>
        <P className="text-[13px]" style={{ color: "#64D2FF" }}>
          See
        </P>
        <Icon name="chevron-right" size={14} color="#64D2FF" />
      </Pressable>
    </Animated.View>
  );
};
