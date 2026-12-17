import { Storage } from "expo-sqlite/kv-store";
import React, { useState } from "react";
import { View } from "react-native";
import Animated, { Easing, FadeIn, FadeOut } from "react-native-reanimated";
import type { SelectExercise } from "../../db/types";
import type { SoreSpot } from "../../workout/spotWarmups";
import { Picture } from "../exercises/ExercisePicture";
import { P } from "../P";
import { StartCardShell } from "../guardrails/StartCardParts";
import { drillTarget } from "./ReadyWarmupSheet";

export const SORE_PINK = "#FF375F";

/**
 * Sore spots hidden by ✕ or Not now, per routine or workout: `prefix` is "spotWarmupHidden:<id>"
 * like readyWarmupHidden's key, with the spot's list key after it.
 */
export const useSpotWarmupHidden = (prefix: string) => {
  const [hidden, setHidden] = useState<string[]>([]);
  const isHidden = (key: string) => {
    if (hidden.includes(key)) return true;
    try {
      return Storage.getItemSync(`${prefix}:${key}`) === "1";
    } catch {
      return false;
    }
  };
  const hide = (key: string) => {
    setHidden(h => [...h, key]);
    try {
      Storage.setItemSync(`${prefix}:${key}`, "1");
    } catch {}
  };
  return { isHidden, hide };
};

/**
 * "Traps / neck sore 3 days ago" with the start cards, above the warm-up: gentle drills for a spot
 * that was sore lately. Add puts them first in Warm-up; Not today hides it here.
 */
export const SpotWarmupCard = ({
  spot,
  ago,
  exerciseById,
  onAdd,
  onHide,
}: {
  spot: SoreSpot;
  /** "sore 3 days ago" */
  ago: string;
  exerciseById: Map<string, SelectExercise>;
  onAdd: () => void;
  onHide: () => void;
}) => {
  const { label, drills } = spot.warmup;
  const n = drills.length;
  return (
    <Animated.View
      entering={FadeIn.duration(280).easing(Easing.out(Easing.cubic))}
      exiting={FadeOut.duration(150)}
    >
      <StartCardShell
        color={SORE_PINK}
        title={`${label} ${ago}`}
        text="Warm it up first with easy drills. Stop if it hurts more."
        actions={[
          {
            label: `Add ${n} ${n === 1 ? "drill" : "drills"}`,
            effect: "They play first in the warm-up",
            onPress: onAdd,
            main: true,
          },
        ]}
        keep="Not today"
        onKeep={onHide}
      >
        <View className="gap-1.5 my-1.5">
          {drills.map(drill => {
            const exercise = exerciseById.get(drill.exerciseId);
            if (!exercise) return null;
            return (
              <View
                key={drill.exerciseId}
                className="flex-row items-center gap-3 rounded-xl bg-[#2c2c2b] p-1.5 pr-3"
              >
                <View className="overflow-hidden rounded-[10px]" style={{ width: 40 }}>
                  <Picture exercise={exercise} shape="square" />
                </View>
                <P
                  className="flex-1 text-[15px] text-white"
                  fontFamily="Rubik-SemiBold"
                  numberOfLines={2}
                >
                  {exercise.name}
                </P>
                <P className="text-[13px] text-[#a1a1a6]">{drillTarget(drill, exercise)}</P>
              </View>
            );
          })}
        </View>
      </StartCardShell>
    </Animated.View>
  );
};
