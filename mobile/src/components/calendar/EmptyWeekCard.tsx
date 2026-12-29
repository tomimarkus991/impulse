import { router } from "expo-router";
import React from "react";
import { View } from "react-native";
import Animated, { Easing, FadeIn } from "react-native-reanimated";
import { useNextNudgeContext } from "../../hooks/useNextNudge";
import { useStartNextWorkout } from "../../hooks/useStartNextWorkout";
import { FAMILY_LABEL } from "../../workout/progress/nextWorkout";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";

/**
 * In place of the next-workout banner until the first finished workout: a ready workout to start,
 * or the Workouts tab to build one. Hidden while a workout runs or one is planned this week
 * (isEmptyWeek). Start shows only when the suggestion has a routine; it has none only when every
 * routine is archived.
 */
export const EmptyWeekCard = ({ onFail }: { onFail: () => void }) => {
  const nudge = useNextNudgeContext();
  const start = useStartNextWorkout(onFail);
  if (!nudge?.empty) return null;
  const w = nudge.first;
  return (
    <Animated.View
      entering={FadeIn.duration(250).easing(Easing.out(Easing.cubic))}
      className="mx-4 mb-2 rounded-xl bg-[#2c2c2b] px-3.5 py-3"
    >
      <P className="text-[12px] text-[#8e8e93] uppercase" style={{ letterSpacing: 0.8 }}>
        Your week is empty
      </P>
      <P className="text-[17px] mt-0.5" fontFamily="Rubik-SemiBold">
        Start with a ready workout
      </P>
      <View className="flex-row flex-wrap gap-2 mt-3">
        {w?.routine && (
          <RealButton
            title={`Start ${FAMILY_LABEL[w.family]}`}
            icon="play"
            size="pillSm"
            onPress={() => start(w)}
          />
        )}
        <RealButton
          variant="neutral"
          title="Build my own"
          size="pillSm"
          onPress={() => router.navigate("/(tabs)/presets")}
        />
      </View>
    </Animated.View>
  );
};
