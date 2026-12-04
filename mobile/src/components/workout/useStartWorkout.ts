import { router } from "expo-router";
import { deleteWorkout } from "../../db/workouts";
import { getActiveWorkout, loadSession } from "../../db/workoutSession";
import { clearRestTimer } from "../../workout/restTimerStore";
import { askAboutActiveWorkout } from "./ActiveWorkoutPrompt";

/**
 * Resolves true when no other session is active. Otherwise asks (in the app's own sheet) to open or
 * discard it, and resolves true only after a discard.
 * `beforeOpen` runs before navigating (the event modal closes itself there, or it stays on top).
 */
export const ensureNoActiveWorkout = async (onChanged: () => void, beforeOpen?: () => void) => {
  const active = await getActiveWorkout();
  if (!active) return true;

  const detail = await loadSession(active.id);
  const setCount = detail?.exercises.reduce((n, we) => n + we.sets.length, 0) ?? 0;
  const choice = await askAboutActiveWorkout(setCount);

  if (choice === "discard") {
    await clearRestTimer();
    deleteWorkout(active.id);
    onChanged();
    return true;
  }
  if (choice === "open") {
    beforeOpen?.();
    router.push(`/workout/${active.id}`);
  }
  return false;
};
