import { Storage } from "expo-sqlite/kv-store";
import { parseDismissedReadiness, pushDismissedReadiness } from "../workout/readiness";

const KEY = "readiness.dismissedWorkouts";

const read = () => {
  try {
    return parseDismissedReadiness(Storage.getItemSync(KEY));
  } catch {
    return [];
  }
};

/** Whether × closed the readiness card on this workout, on this phone. */
export const isReadinessDismissed = (workoutId: string) => read().includes(workoutId);

export const dismissReadiness = (workoutId: string) => {
  try {
    Storage.setItemSync(KEY, JSON.stringify(pushDismissedReadiness(read(), workoutId)));
  } catch {
    // Not saved: the card shows again on the next visit
  }
};
