import { Storage } from "expo-sqlite/kv-store";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import Animated, { Easing, FadeIn, FadeOut } from "react-native-reanimated";
import type { SelectExercise } from "../../db/types";
import { cardDrills, nextDrill } from "../../workout/drillSwap";
import type { WarmupDrill } from "../../workout/readyWarmups";
import type { SoreSpot } from "../../workout/spotWarmups";
import { Icon } from "../ui/Icon";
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
 * that was sore lately. Another swaps one drill for the next gentle one; Add puts them first in
 * Warm-up; Not today hides it here.
 */
export const SpotWarmupCard = ({
  spot,
  ago,
  exerciseById,
  pool,
  haveIds,
  skipped,
  onSkip,
  onAdd,
  onHide,
}: {
  spot: SoreSpot;
  /** "sore 3 days ago" */
  ago: string;
  exerciseById: Map<string, SelectExercise>;
  /** Every drill Another can go through for this spot (drillPool) */
  pool: WarmupDrill[];
  /** Exercises already in the workout */
  haveIds: string[];
  /** Drills skipped for this spot this workout, shared with the Another on added drills */
  skipped: string[];
  /** Another passed over this drill */
  onSkip: (exerciseId: string) => void;
  /** Adds the drills the card shows */
  onAdd: (drills: WarmupDrill[]) => void;
  onHide: () => void;
}) => {
  const { label } = spot.warmup;
  const [drills, setDrills] = useState(() =>
    cardDrills(spot.warmup.drills, pool, haveIds, skipped)
  );
  const n = drills.length;
  const shownIds = drills.map(d => d.exerciseId);
  // The drill Another would bring in: the first one not in the workout, on the card or skipped
  const next = nextDrill(pool, [...haveIds, ...shownIds], skipped);
  const another = (i: number) => {
    if (!next) return;
    onSkip(drills[i].exerciseId);
    setDrills(ds => ds.map((d, j) => (j === i ? next : d)));
  };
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
            onPress: () => onAdd(drills),
            main: true,
          },
        ]}
        keep="Not today"
        onKeep={onHide}
      >
        <View className="gap-1.5 my-1.5">
          {drills.map((drill, i) => {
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
                {next && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Another drill instead of ${exercise.name}`}
                    onPress={() => another(i)}
                    hitSlop={8}
                    className="flex-row items-center gap-1 px-2 h-7 rounded-lg active:opacity-70"
                    style={{ backgroundColor: "rgba(255,55,95,0.15)" }}
                  >
                    <Icon name="swap" size={14} color={SORE_PINK} />
                    <P
                      className="text-[13px]"
                      fontFamily="Rubik-SemiBold"
                      style={{ color: SORE_PINK }}
                    >
                      Another
                    </P>
                  </Pressable>
                )}
              </View>
            );
          })}
        </View>
      </StartCardShell>
    </Animated.View>
  );
};
