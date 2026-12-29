import { router } from "expo-router";
import { useCallback, useRef } from "react";
import { ensureNoActiveWorkout } from "../components/workout/useStartWorkout";
import { startNextWorkout } from "../db/nextWorkout";
import type { NextWorkout } from "../workout/progress/nextWorkout";
import { useEvent } from "./EventContext";

/**
 * Start on a suggested workout (the Progress card, the calendar's empty week card): asks about a
 * workout already running, starts the routine with the suggestion's exercises and opens it.
 * `onFail` shows the caller's "Couldn't start" toast.
 */
export const useStartNextWorkout = (onFail: () => void) => {
  const { reloadEvents, reloadWorkoutStatus } = useEvent();
  // A second tap before the workout is made would start two
  const starting = useRef(false);
  // The latest callback, without rebuilding the start: memoised cards hold it
  const fail = useRef(onFail);
  fail.current = onFail;
  return useCallback(
    async (w: NextWorkout) => {
      if (!w.routine || starting.current) return;
      starting.current = true;
      try {
        if (!(await ensureNoActiveWorkout(reloadWorkoutStatus))) return;
        const id = await startNextWorkout(w.routine.id, w.exercises);
        reloadEvents();
        reloadWorkoutStatus();
        if (id) router.push(`/workout/${id}`);
        else fail.current();
      } catch {
        fail.current();
      } finally {
        starting.current = false;
      }
    },
    [reloadEvents, reloadWorkoutStatus]
  );
};
