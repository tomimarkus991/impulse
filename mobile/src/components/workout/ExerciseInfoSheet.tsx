import React, { useState } from "react";
import type { SelectExercise } from "../../db/types";
import { ExerciseDetails } from "../exercises/ExerciseInfo";
import { Sheet, SheetScrollView } from "../ui/Sheet";
import { RestBanner } from "./WorkoutHero";

/**
 * The library's info page for an exercise in the workout, opened by tapping its name. Read only:
 * a progression step shows that exercise in place, and the rest countdown stays on top.
 */
export const ExerciseInfoSheet = ({
  exercise,
  all,
  color,
  onClose,
}: {
  exercise: SelectExercise;
  all: SelectExercise[];
  /** The routine's colour, behind the rest countdown */
  color: string;
  onClose: () => void;
}) => {
  const [shown, setShown] = useState(exercise);
  return (
    <Sheet visible onClose={onClose} tall fill>
      <RestBanner color={color} />
      {/* Keyed, so another exercise starts at the top */}
      <SheetScrollView key={shown.id} contentContainerStyle={{ gap: 14, paddingBottom: 24 }}>
        <ExerciseDetails exercise={shown} all={all} onOpen={setShown} onClose={onClose} />
      </SheetScrollView>
    </Sheet>
  );
};
