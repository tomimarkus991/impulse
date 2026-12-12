import { Storage } from "expo-sqlite/kv-store";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import Animated, { Easing, FadeIn, FadeOut } from "react-native-reanimated";
import type { SelectExercise } from "../../db/types";
import type { SoreSpot } from "../../workout/spotWarmups";
import { Picture } from "../exercises/ExercisePicture";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";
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
 * "✚ Traps / neck · sore 3 days ago" in a Warm-up section: gentle drills for a spot that was
 * sore lately, above the ready warm-up. Add puts them first in Warm-up; Not now and ✕ hide it here.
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
  return (
    <Animated.View
      entering={FadeIn.duration(280).easing(Easing.out(Easing.cubic))}
      exiting={FadeOut.duration(150)}
      className="gap-2 rounded-2xl p-3"
      style={{ borderWidth: 1.5, borderStyle: "dashed", borderColor: "rgba(255,55,95,0.6)" }}
    >
      <View className="flex-row items-center gap-2">
        <P className="text-[15px]" style={{ color: SORE_PINK }}>
          ✚
        </P>
        <P className="flex-1 text-[15px] text-[#a1a1a6]" numberOfLines={1}>
          <P className="text-[15px] text-white" fontFamily="Rubik-SemiBold">
            {label}
          </P>
          {` · ${ago}`}
        </P>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Hide the ${label} drills here`}
          onPress={onHide}
          hitSlop={8}
          className="items-center justify-center size-8"
        >
          <Icon name="close" size={18} color="#6b6b6e" />
        </Pressable>
      </View>
      <P className="text-[14px] text-[#a1a1a6]">
        Easy drills to warm it up first. Stop if it hurts more.
      </P>
      <View>
        {drills.map(drill => {
          const exercise = exerciseById.get(drill.exerciseId);
          if (!exercise) return null;
          return (
            <View
              key={drill.exerciseId}
              className="flex-row items-center gap-3 py-2"
              style={{ borderTopWidth: 1, borderTopColor: "#2c2c2e" }}
            >
              <View className="overflow-hidden rounded-[10px]" style={{ width: 48 }}>
                <Picture exercise={exercise} shape="square" />
              </View>
              <P className="flex-1 text-[16px] text-white" numberOfLines={2}>
                {exercise.name}
              </P>
              <P className="text-[14px] text-[#a1a1a6]">{drillTarget(drill, exercise)}</P>
            </View>
          );
        })}
      </View>
      <View className="flex-row gap-2 pt-1">
        <RealButton
          size="pillSm"
          icon="add"
          title={`Add ${drills.length} ${drills.length === 1 ? "drill" : "drills"}`}
          color={SORE_PINK}
          accessibilityLabel={`Add ${label} drills to Warm-up`}
          onPress={onAdd}
        />
        <RealButton size="pillSm" variant="neutral" title="Not now" onPress={onHide} />
      </View>
    </Animated.View>
  );
};
