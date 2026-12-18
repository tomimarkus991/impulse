import { useLocalSearchParams } from "expo-router";
import React from "react";
import { ExerciseProgress } from "../../src/components/progress/ExerciseProgress";

export default function ExerciseProgressScreen() {
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  // Keyed: a ladder step pushes this route again with another exercise
  return <ExerciseProgress key={exerciseId} exerciseId={exerciseId} />;
}
