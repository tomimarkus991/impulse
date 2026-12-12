import { Storage } from "expo-sqlite/kv-store";
import { parseDismissedReadiness, pushDismissedReadiness } from "../workout/readiness";

const KEY = "lightOffer.shownWorkouts";

// The same short list of workout ids as the readiness card's ×
const read = () => {
  try {
    return parseDismissedReadiness(Storage.getItemSync(KEY));
  } catch {
    return [];
  }
};

/** Whether this workout already showed a light version offer, on this phone: it shows once */
export const isLightOffered = (workoutId: string) => read().includes(workoutId);

export const markLightOffered = (workoutId: string) => {
  try {
    Storage.setItemSync(KEY, JSON.stringify(pushDismissedReadiness(read(), workoutId)));
  } catch {
    // Not saved: an Unwell offer may show again on the next visit
  }
};
