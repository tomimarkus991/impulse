import React, { useState } from "react";
import { View } from "react-native";
import type { SelectExercise } from "../../db/types";
import { ExerciseDetails } from "../exercises/ExerciseInfo";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Sheet, SheetScrollView } from "../ui/Sheet";
import { WARMUP_ORANGE } from "../warmups/ReadyWarmupCard";
import { clockText } from "./text";

/**
 * ⓘ on the player: the exercise's info over the paused timer, with "Paused · 0:19 left" and
 * Resume. Closing it any way (✕ on the picture, a drag, back) resumes too. In a running break it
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
  const [shown, setShown] = useState(exercise);
  return (
    <Sheet visible onClose={onResume} tall fill>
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
      {/* Keyed, so another exercise starts at the top */}
      <SheetScrollView key={shown.id} contentContainerStyle={{ gap: 14, paddingBottom: 24 }}>
        <ExerciseDetails exercise={shown} all={all} onOpen={setShown} onClose={onResume} />
      </SheetScrollView>
    </Sheet>
  );
};
