import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { loadEquipment } from "../db/equipment";
import { loadExercises } from "../db/exercises";
import {
  loadFirstWorkoutAt,
  loadIllness,
  loadProgressSets,
  loadWorkoutDays,
} from "../db/progressHistory";
import type { ExerciseKind, LoadStyle } from "../db/types";
import type { Outcome } from "../workout/progress/chart";
import { records } from "../workout/progress/records";
import { fillBodyweight } from "../workout/progress/strength";
import type { BandInfo, ProgressExercise, ProgressSet } from "../workout/progress/types";
import { weeklyVolume } from "../workout/progress/weeklyVolume";

type Raw = {
  sets: ProgressSet[];
  exercises: Map<string, ProgressExercise>;
  bands: Map<string, BandInfo>;
  illness: Outcome[];
  firstWorkoutAt: string | null;
  /** Every finished workout's start but log results, for the overview */
  workoutStarts: string[];
};

/** Loads history whenever the screen gains focus, and runs the progress functions over it. */
export const useProgress = () => {
  const [raw, setRaw] = useState<Raw | null>(null);
  const [tick, setTick] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      Promise.all([
        loadProgressSets(),
        loadExercises(),
        loadEquipment(),
        loadIllness(),
        loadFirstWorkoutAt(),
        loadWorkoutDays(),
      ]).then(([sets, exercises, equipment, illness, firstWorkoutAt, workoutStarts]) => {
        if (!live) return;
        setRaw({
          sets: fillBodyweight(sets),
          exercises: new Map(
            exercises.map(e => [
              e.id,
              {
                id: e.id,
                name: e.name,
                pattern: e.pattern,
                kind: e.kind as ExerciseKind,
                perSide: e.perSide,
                loadStyle: e.loadStyle as LoadStyle,
                image: e.image,
                progressions: e.progressions,
                archived: e.archived,
              },
            ])
          ),
          bands: new Map(
            equipment.map(b => [
              b.id,
              { id: b.id, name: b.name, assistKg: b.assistKg, strength: b.strength },
            ])
          ),
          illness,
          firstWorkoutAt,
          workoutStarts,
        });
      });
      return () => {
        live = false;
      };
    }, [tick])
  );

  const computed = useMemo(() => {
    if (!raw) return null;
    const { events, best } = records(raw.sets, raw.bands, raw.firstWorkoutAt);
    const volume = weeklyVolume(raw.sets, raw.exercises, new Date());
    const bandNames = new Map([...raw.bands.values()].map(b => [b.id, b.name]));
    return { ...raw, events, best, volume, bandNames };
  }, [raw]);

  return { data: computed, reload: () => setTick(t => t + 1) };
};
