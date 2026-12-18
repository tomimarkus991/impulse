import * as Haptics from "expo-haptics";
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { contextLine } from "../../achievements/context";
import { byLevel, isNew } from "../../achievements/grid";
import { loadAchievements } from "../../achievements/load";
import { LEVEL_NAME, levelRank } from "../../achievements/levels";
import type { BadgeState } from "../../achievements/types";
import type { ExerciseKind, LoadStyle } from "../../db/types";
import { formatSet } from "../../workout/formatSet";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { BadgeCard } from "../badges/BadgeCard";

/** Made Shiny by this workout, not unlocked by it: "Shiny comeback" with a star (spec 2.5). */
const shinyHere = (s: BadgeState, workoutId: string) =>
  s.shinyBy?.workoutId === workoutId && s.earnedBy?.workoutId !== workoutId;

/**
 * The badges this workout unlocked or made Shiny, highest level first, and each one's context
 * line ("3 reps · +30 kg · after 8 months at +20 kg"); empty while loading or when there are none.
 * `savedRpe` is the rating once it's written: the RPE is picked on this page, after the workout
 * finished, so Honest effort can only become new after that write. Re-runs when it changes.
 */
export const useWorkoutUnlocks = (workoutId: string, savedRpe: number | null) => {
  const [result, setResult] = useState<{ unlocks: BadgeState[]; context: Map<string, string> }>({
    unlocks: [],
    context: new Map(),
  });
  useEffect(() => {
    let live = true;
    loadAchievements()
      .then(d => {
        if (!live) return;
        const unlocks = byLevel(d.states.filter(s => isNew(s, workoutId)));
        const bandNames = new Map([...d.bands.values()].map(b => [b.id, b.name]));
        const context = new Map<string, string>();
        for (const s of unlocks) {
          const shiny = shinyHere(s, workoutId);
          const setId = (shiny ? s.shinyBy : s.earnedBy)?.setId;
          const set = setId ? d.sets.find(x => x.setId === setId) : undefined;
          const ex = set ? d.exercises.find(e => e.id === set.exerciseId) : undefined;
          const setText =
            set && ex
              ? formatSet(
                  set.segments,
                  ex.kind as ExerciseKind,
                  ex.loadStyle as LoadStyle,
                  bandNames
                )
              : null;
          const line = contextLine(s, d.states, setText, shiny);
          if (line) context.set(s.badge.id, line);
        }
        setResult({ unlocks, context });
      })
      .catch(e => console.warn("Finish page: achievements failed to load", e));
    return () => {
      live = false;
    };
  }, [workoutId, savedRpe]);
  return result;
};

/** Spec 2.5: Holo and up flip in with a success haptic; reduced motion keeps the haptic only. */
const FlipIn = ({ flip, children }: { flip: boolean; children: React.ReactNode }) => {
  const reduceMotion = useReducedMotion();
  const turn = useSharedValue(flip && !reduceMotion ? 90 : 0);
  useEffect(() => {
    if (!flip) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    if (!reduceMotion)
      turn.value = withTiming(0, { duration: 650, easing: Easing.out(Easing.back(1.4)) });
    // Once per card: the parent keys this by badge
  }, []);
  const style = useAnimatedStyle(() => ({
    transform: [{ perspective: 800 }, { rotateY: `${turn.value}deg` }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
};

export const UnlockedSection = ({
  unlocks,
  context,
  workoutId,
  celebrate,
}: {
  unlocks: BadgeState[];
  context: Map<string, string>;
  workoutId: string;
  /** False when the results are reopened later: no flip, no haptic */
  celebrate: boolean;
}) => {
  const [top, ...rest] = unlocks;
  const line = context.get(top.badge.id);
  const comeback = shinyHere(top, workoutId);
  return (
    <View className="gap-3">
      <View className="items-center bg-[#2c2c2b] rounded-xl py-4 px-3">
        <FlipIn
          key={top.badge.id}
          flip={celebrate && levelRank(top.badge.level) >= levelRank("advanced")}
        >
          <BadgeCard state={top} size="large" width={180} />
        </FlipIn>
        <View className="flex-row items-center gap-1 mt-2">
          {comeback && <Icon name="star" size={14} />}
          <P
            className="text-[13px] uppercase"
            style={{ letterSpacing: 0.8, color: comeback ? "#FFE680" : "#8e8e93" }}
          >
            {comeback ? "Shiny comeback" : `Unlocked · ${LEVEL_NAME[top.badge.level]}`}
          </P>
        </View>
        {line ? (
          <P className="text-[14px] text-[#a1a1a6] mt-1 text-center" numberOfLines={2}>
            {line}
          </P>
        ) : null}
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
          <View className="flex-row items-center gap-1">
            {shinyHere(s, workoutId) && <Icon name="star" size={13} />}
            <P className="text-[13px] text-[#8e8e93]">
              {shinyHere(s, workoutId) ? "Shiny" : LEVEL_NAME[s.badge.level]}
            </P>
          </View>
        </View>
      ))}
    </View>
  );
};
