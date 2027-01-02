import React from "react";
import { View } from "react-native";
import type { SelectExercise } from "../../db/types";
import { ExerciseSheet } from "../exercises/ExerciseSheet";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { WARMUP_ORANGE } from "../warmups/ReadyWarmupCard";
import { clockText } from "./text";

/**
 * ⓘ on the player: the exercise's info over the paused timer, with "Paused · 0:19 left" and
 * Resume. Closing it any way (Close, a drag, back) resumes too. In a running break it
 * shows the next exercise with "Break · 0:12 left" and Back, as the break goes on.
 */
export const TimerInfoSheet = ({
  exercise,
  all,
  left,
  inBreak = false,
  onResume,
}: {
  exercise: SelectExercise;
  all: SelectExercise[];
  /** The paused step's seconds left */
  left: number;
  /** Read in a running break: the timer isn't paused */
  inBreak?: boolean;
  onResume: () => void;
}) => {
  const top = (
    <View className="flex-row items-center gap-3 pb-3">
      <View
        className="flex-row items-center gap-2 rounded-xl px-3 py-1.5"
        style={{ backgroundColor: `${WARMUP_ORANGE}26` }}
      >
        <View className="h-2 w-2 rounded-sm" style={{ backgroundColor: WARMUP_ORANGE }} />
        <P
          className="text-[14px]"
          fontFamily="Rubik-SemiBold"
          style={{ color: WARMUP_ORANGE, fontVariant: ["tabular-nums"] }}
        >
          {`${inBreak ? "Break" : "Paused"} · ${clockText(left)} left`}
        </P>
      </View>
      <View className="flex-1" />
      <RealButton
        size="pillSm"
        color={WARMUP_ORANGE}
        icon={inBreak ? undefined : "play"}
        title={inBreak ? "Back" : "Resume"}
        onPress={onResume}
      />
    </View>
  );
  return (
    <ExerciseSheet
      exercise={exercise}
      all={all}
      entry="warmup"
      top={top}
      // A route would leave the timer behind
      fullPage={false}
      onClose={onResume}
    />
  );
};
