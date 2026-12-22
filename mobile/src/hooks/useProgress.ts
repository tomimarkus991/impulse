import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  cachedEquipment,
  cachedExercises,
  cachedFirstWorkoutAt,
  cachedIllness,
  cachedProgressSets,
  cachedSuggestionRoutines,
  cachedTimerCredits,
  cachedPausedDays,
  cachedPlannedSessions,
  cachedWorkoutDays,
} from "../db/historyCache";
import { exerciseSettings } from "../db/exerciseSettings";
import type { ExerciseKind, LoadStyle } from "../db/types";
import type { Outcome } from "../workout/progress/chart";
import { sharedRecords } from "../workout/progress/records";
import { bestOneRms, fillBodyweight } from "../workout/progress/strength";
import type { BandInfo, ProgressExercise, ProgressSet } from "../workout/progress/types";
import type { SuggestionRoutine } from "../workout/progress/weekSuggestions";
import type { PlannedSession } from "../workout/progress/plannedVolume";
import type { TimerCredit } from "../workout/progress/timerCredits";
import { weeklyVolume } from "../workout/progress/weeklyVolume";

type Raw = {
  sets: ProgressSet[];
  /** The sets and equipment as loaded, for the records shared with the tab bar's New PR state */
  loadedSets: ProgressSet[];
  equipment: readonly BandInfo[];
  /** Timer runs that count toward the weekly volume without sets */
  credits: TimerCredit[];
  exercises: Map<string, ProgressExercise>;
  /** The exercise rows as loaded, for the records shared with the tab bar's New PR state */
  exerciseRows: Awaited<ReturnType<typeof cachedExercises>>;
  bands: Map<string, BandInfo>;
  illness: Outcome[];
  /** yyyy-MM-dd days on a trip or busy, which pause the streak */
  away: ReadonlySet<string>;
  firstWorkoutAt: string | null;
  /** Every finished workout's start but log results, for the overview */
  workoutStarts: string[];
  /** Routines a Last week suggestion can add to */
  routines: SuggestionRoutine[];
  /** Routine events and workouts in progress, for the week card's planned sets */
  planned: PlannedSession[];
};

/**
 * Loads history whenever the screen gains focus, and runs the progress functions over it. The
 * loads are cached until the data changes; a visit that gets the same results back keeps the last
 * data, so nothing is recomputed or re-rendered.
 */
export const useProgress = () => {
  const [raw, setRaw] = useState<Raw | null>(null);
  const [tick, setTick] = useState(0);
  // What the last visit loaded, to tell whether anything changed since
  const last = useRef<unknown[]>([]);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      Promise.all([
        cachedProgressSets(),
        cachedExercises(),
        cachedEquipment(),
        cachedIllness(),
        cachedFirstWorkoutAt(),
        cachedWorkoutDays(),
        cachedTimerCredits(),
        cachedPausedDays(),
        cachedSuggestionRoutines(),
        cachedPlannedSessions(),
      ]).then(loaded => {
        if (!live) return;
        if (loaded.length === last.current.length && loaded.every((v, i) => v === last.current[i]))
          return;
        last.current = loaded;
        const [
          sets,
          exercises,
          equipment,
          illness,
          firstWorkoutAt,
          workoutStarts,
          credits,
          away,
          routines,
          planned,
        ] = loaded;
        setRaw({
          sets: fillBodyweight(sets),
          loadedSets: sets,
          equipment,
          credits,
          exerciseRows: exercises,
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
                settings: exerciseSettings(e),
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
          away,
          firstWorkoutAt,
          workoutStarts,
          routines,
          planned,
        });
      });
      return () => {
        live = false;
      };
    }, [tick])
  );

  const computed = useMemo(() => {
    if (!raw) return null;
    const { events, best } = sharedRecords(
      raw.loadedSets,
      raw.equipment,
      raw.firstWorkoutAt,
      raw.exerciseRows
    );
    const volume = weeklyVolume(raw.sets, raw.exercises, new Date(), raw.credits);
    const bandNames = new Map([...raw.bands.values()].map(b => [b.id, b.name]));
    // Each exercise's best estimated 1RM, for the record cards' tag
    const estimates = bestOneRms(raw.sets, raw.exercises, raw.bands);
    return { ...raw, events, best, volume, bandNames, estimates };
  }, [raw]);

  return { data: computed, reload: () => setTick(t => t + 1) };
};
