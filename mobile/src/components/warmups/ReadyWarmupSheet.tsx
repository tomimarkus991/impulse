import React, { useEffect, useRef, useState, type MutableRefObject } from "react";
import { Pressable, ScrollView, View } from "react-native";
import Animated from "react-native-reanimated";
import type { SelectExercise } from "../../db/types";
import {
  missingDrills,
  READY_WARMUPS,
  readyWarmup,
  shortTitle,
  warmupMinutes,
  type ReadyWarmupKey,
  type WarmupDrill,
} from "../../workout/readyWarmups";
import { ExercisePages } from "../exercises/ExerciseSheet";
import { Picture } from "../exercises/ExercisePicture";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";
import { RealChip } from "../ui/RealChip";
import { Sheet, SHEET_COLOR, SheetScrollView, useSheetLayer } from "../ui/Sheet";
import { WARMUP_ORANGE } from "./ReadyWarmupCard";

/** "10", "10 each side", "30 s", "30 s each side" */
export const drillTarget = (
  drill: WarmupDrill,
  exercise?: Pick<SelectExercise, "kind" | "perSide">
) =>
  `${exercise?.kind === "reps" ? drill.target : `${drill.target} s`}${
    exercise?.perSide ? " each side" : ""
  }`;

/** A drill's About and Progress pages over the list; a drag down or Close slides it away (like the picker's info) */
export const DrillInfo = ({
  exercise,
  all,
  onOpen,
  onClose,
  dismissRef,
}: {
  exercise: SelectExercise;
  all: SelectExercise[];
  onOpen: (e: SelectExercise) => void;
  onClose: () => void;
  dismissRef: MutableRefObject<(() => void) | null>;
}) => {
  const { style, dismiss } = useSheetLayer(onClose);
  useEffect(() => {
    dismissRef.current = dismiss;
    return () => {
      dismissRef.current = null;
    };
  }, [dismissRef, dismiss]);
  return (
    <Animated.View
      className="absolute inset-0"
      accessibilityViewIsModal
      style={[{ zIndex: 10, backgroundColor: SHEET_COLOR }, style]}
    >
      {/* Always in a sheet, where the full progress page would open behind it: no link */}
      <ExercisePages
        exercise={exercise}
        all={all}
        initialTab="about"
        onOpen={onOpen}
        onClose={dismiss}
      />
    </Animated.View>
  );
};

/**
 * The drills of a ready warm-up, each with its picture; chips switch to another warm-up, and the
 * auto-pick's chip says "Suggested". The button adds the drills the routine or workout doesn't
 * have yet, so a second warm-up adds only the drills the first didn't. Tapping a row shows its how-to.
 */
export const ReadyWarmupSheet = ({
  initial,
  suggested,
  reason,
  exercises,
  haveIds,
  onAdd,
  onClose,
}: {
  initial: ReadyWarmupKey;
  /** The auto-pick: its chip carries "Suggested" */
  suggested: ReadyWarmupKey;
  /** Why it is suggested, shown while its chip is selected */
  reason: string;
  /** Every exercise, for names, pictures and the how-to */
  exercises: SelectExercise[];
  /** Exercises already in the routine or workout: their drills aren't added twice */
  haveIds: string[];
  onAdd: (key: ReadyWarmupKey, drills: WarmupDrill[]) => void;
  onClose: () => void;
}) => {
  const [key, setKey] = useState(initial);
  const [infoId, setInfoId] = useState<string | null>(null);
  const dismissInfo = useRef<(() => void) | null>(null);
  const byId = new Map(exercises.map(e => [e.id, e]));
  const warmup = readyWarmup(key, byId);
  const missing = missingDrills(warmup, haveIds);
  const minutes = warmupMinutes(warmup, id => byId.get(id));
  const info = infoId ? byId.get(infoId) : undefined;

  return (
    <Sheet
      visible
      tall
      fill
      onClose={onClose}
      stepBack={() => {
        if (!dismissInfo.current) return false;
        dismissInfo.current();
        return true;
      }}
    >
      <View className="flex-1">
        <SheetScrollView contentContainerStyle={{ gap: 12, paddingBottom: 24 }}>
          <P className="text-[22px] text-white" fontFamily="Rubik-SemiBold">
            {warmup.title}
          </P>
          {key === suggested && <P className="-mt-2 text-[14px] text-[#a1a1a6]">{reason}</P>}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
          >
            {READY_WARMUPS.map(w => (
              <RealChip
                key={w.key}
                label={shortTitle(w.key)}
                selected={w.key === key}
                badge={w.key === suggested ? "Suggested" : undefined}
                onPress={() => setKey(w.key)}
              />
            ))}
          </ScrollView>
          <P className="text-[14px] text-[#a1a1a6]">
            {`${warmup.focus}. About ${minutes} min, one set each at an easy pace.`}
          </P>
          <View>
            {warmup.drills.map(drill => {
              const exercise = byId.get(drill.exerciseId);
              if (!exercise) return null;
              const have = !missing.includes(drill);
              return (
                <Pressable
                  key={drill.exerciseId}
                  accessibilityRole="button"
                  accessibilityHint="Shows how to do it"
                  onPress={() => setInfoId(exercise.id)}
                  className="flex-row items-center gap-3 py-2 active:opacity-70"
                  style={{ borderTopWidth: 1, borderTopColor: "#2c2c2e" }}
                >
                  <View className="overflow-hidden rounded-[10px]" style={{ width: 48 }}>
                    <Picture exercise={exercise} shape="square" />
                  </View>
                  <P className="flex-1 text-[16px] text-white" numberOfLines={2}>
                    {exercise.name}
                  </P>
                  {have ? (
                    <View className="flex-row items-center gap-1">
                      <Icon name="check" size={14} color="#8e8e93" />
                      <P className="text-[13px] text-[#8e8e93]">In it</P>
                    </View>
                  ) : (
                    <P className="text-[14px] text-[#a1a1a6]">{drillTarget(drill, exercise)}</P>
                  )}
                </Pressable>
              );
            })}
          </View>
          <RealButton
            icon={missing.length ? "add" : undefined}
            color={missing.length ? WARMUP_ORANGE : undefined}
            variant="neutral"
            disabled={!missing.length}
            title={
              missing.length
                ? `Add ${warmup.title} · ${missing.length} ${missing.length === 1 ? "drill" : "drills"}`
                : "All drills are in"
            }
            onPress={() => onAdd(key, missing)}
          />
        </SheetScrollView>
        {info && (
          // Not keyed by the exercise: a step tapped on it swaps in place and keeps the page
          <DrillInfo
            exercise={info}
            all={exercises}
            onOpen={e => setInfoId(e.id)}
            onClose={() => setInfoId(null)}
            dismissRef={dismissInfo}
          />
        )}
      </View>
    </Sheet>
  );
};
