import { router } from "expo-router";
import { Alert } from "react-native";
import { deleteWorkout } from "../../db/workouts";
import { getActiveWorkout } from "../../db/workoutSession";
import { clearRestTimer } from "../../workout/restTimerStore";

/**
 * Resolves true when no other session is active. Otherwise offers Open or Discard and resolves false.
 * `beforeOpen` runs before navigating (the event modal closes itself there, or it stays on top).
 */
export const ensureNoActiveWorkout = async (onChanged: () => void, beforeOpen?: () => void) => {
  const active = await getActiveWorkout();
  if (!active) return true;

  return new Promise<boolean>(resolve =>
    Alert.alert(
      "A workout is still running",
      "Finish or discard it before starting another.",
      [
        { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
        {
          text: "Discard it",
          style: "destructive",
          onPress: async () => {
            await clearRestTimer();
            deleteWorkout(active.id);
            onChanged();
            resolve(true);
          },
        },
        {
          text: "Open it",
          onPress: () => {
            beforeOpen?.();
            router.push(`/workout/${active.id}`);
            resolve(false);
          },
        },
      ],
      { cancelable: true, onDismiss: () => resolve(false) }
    )
  );
};
