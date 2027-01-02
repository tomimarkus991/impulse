import { format } from "date-fns";
import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import type { Pattern } from "../../db/types";
import { useLevel } from "../../settings/profile";
import { useTrainingGoal } from "../../settings/trainingGoal";
import { SEED_ORDER } from "../../workout/exerciseSuggestions";
import { PATTERN_LABEL } from "../../workout/labels";
import { missedFamilies } from "../../workout/progress/missedFamilies";
import {
  coveredText,
  nextTitle,
  nextWhy,
  nextWorkout,
  type NextWorkout,
} from "../../workout/progress/nextWorkout";
import { modesOf } from "../../workout/progress/patternModes";
import type { PlannedSession } from "../../workout/progress/plannedVolume";
import type { TimerCredit } from "../../workout/progress/timerCredits";
import type { ProgressExercise, ProgressSet } from "../../workout/progress/types";
import type { SuggestionRoutine } from "../../workout/progress/weekSuggestions";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";
import { ExerciseThumb } from "./ExerciseThumb";
import { RoutinePickSheet } from "./RoutinePickSheet";
import type { HintRef } from "../hints/hintController";

/**
 * The suggested next workout (roadmap 28): the group furthest behind over the last 7 days and 3–5
 * exercises for it. Start runs a routine now with them added to that workout only.
 */
export const NextWorkoutCard = ({
  sets,
  exercises,
  credits,
  routines,
  planned,
  now,
  onStart,
  onLayoutY,
  targetRef,
}: {
  sets: ProgressSet[];
  exercises: Map<string, ProgressExercise>;
  credits: TimerCredit[];
  routines: SuggestionRoutine[];
  planned: PlannedSession[];
  now: Date;
  onStart: (w: NextWorkout) => void;
  /** Where the card sits in the tab's scroll, so a nudge can open the tab at it */
  onLayoutY?: (y: number) => void;
  /** The Progress tour's next step (roadmap 9 ②): the whole card */
  targetRef?: HintRef;
}) => {
  const [picked, setPicked] = useState<number | null>(null);
  const [changing, setChanging] = useState(false);
  // Shared with the week card, so a goal changed there redraws this card at once
  const goal = useTrainingGoal();
  const modes = useMemo(() => modesOf(goal), [goal]);
  const level = useLevel();
  const w = useMemo(
    () =>
      nextWorkout({
        sets,
        exercises,
        routines,
        seedOrder: SEED_ORDER,
        now,
        modes,
        credits,
        planned,
        picked,
        // Same rule as the nudge: a session missed this week stays skipped
        leaveOut: missedFamilies(planned, exercises, now),
        level,
      }),
    [sets, exercises, routines, now, modes, credits, planned, picked, level]
  );
  if (!w) return null;
  const why = nextWhy(w);
  return (
    <View
      ref={targetRef}
      collapsable={false}
      className="bg-[#2c2c2b] rounded-2xl p-3.5"
      onLayout={e => onLayoutY?.(e.nativeEvent.layout.y)}
    >
      <P className="text-[13px] text-[#8e8e93] uppercase" style={{ letterSpacing: 0.8 }}>
        Next workout
      </P>
      <P className="text-[18px] mt-1" fontFamily="Rubik-SemiBold">
        {nextTitle(w)}
      </P>
      <P className="text-[13px] text-[#a1a1a6] mt-1">
        <P className="text-[13px]" style={{ color: "#FF9F0A" }} fontFamily="Rubik-SemiBold">
          {why.count}
        </P>
        {why.rest}
      </P>
      {coveredText(w) && <P className="text-[13px] text-[#d1d1d6] mt-2">{coveredText(w)}</P>}
      <View className="mt-2.5">
        {w.exercises.map(e => (
          <View
            key={e.id}
            className="flex-row items-center gap-2.5 py-2"
            style={{ borderTopWidth: 1, borderTopColor: "#3a3a39" }}
          >
            <ExerciseThumb
              exercise={{
                id: e.id,
                name: e.name,
                pattern: e.pattern,
                image: exercises.get(e.id)?.image ?? null,
              }}
            />
            <View className="flex-1">
              <P className="text-[14px] text-[#f2f2f7]" numberOfLines={1}>
                {e.name}
              </P>
              <P className="text-[11px] text-[#8e8e93]" numberOfLines={1}>
                {`${PATTERN_LABEL[e.pattern as Pattern] ?? e.pattern} · ${
                  e.lastDone ? `last ${format(new Date(e.lastDone), "d MMM")}` : "new to you"
                }`}
              </P>
            </View>
            <P className="text-[14px] text-[#d1d1d6]">
              {e.sets} {e.sets === 1 ? "set" : "sets"}
            </P>
          </View>
        ))}
      </View>
      {w.routine ? (
        <View className="flex-row items-center gap-2 mt-2">
          <Pressable
            onPress={() => setChanging(true)}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`Added to your ${w.routine.title} workout. Change routine`}
            className="flex-1 flex-row items-center gap-1.5 active:opacity-70"
          >
            <View className="size-2 rounded-sm" style={{ backgroundColor: w.routine.color }} />
            <P className="text-[13px] text-[#a1a1a6] shrink" numberOfLines={1}>
              {w.exercises.length ? "Added to your " : "Your "}
              <P className="text-[13px] text-[#f2f2f7]" fontFamily="Rubik-Medium">
                {w.routine.title}
              </P>
              {" workout"}
            </P>
            <Icon name="chevron-down" size={12} color="#A1A1A6" />
          </Pressable>
          <RealButton
            title="Start"
            icon="play"
            size="pillSm"
            onPress={() => onStart(w)}
            accessibilityLabel={`Start ${w.routine.title} with these exercises`}
          />
        </View>
      ) : (
        <P className="text-[12px] text-[#8e8e93] mt-2">Make a routine to start this as a workout</P>
      )}
      <RoutinePickSheet
        visible={changing}
        title="Add them to which routine?"
        routines={routines}
        onPick={id => {
          setPicked(id);
          setChanging(false);
        }}
        onClose={() => setChanging(false)}
      />
    </View>
  );
};
