import { Storage } from "expo-sqlite/kv-store";

const SEEN = "progress.prSeenAt";
const DISMISSED = "progress.prCardDismissed";

const read = (key: string): string | null => {
  try {
    return Storage.getItemSync(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string) => {
  try {
    Storage.setItemSync(key, value);
  } catch {
    // Not saved: the dot or card may show once more
  }
};

/** When the Progress tab was last opened, ISO; null before the first time (spec 2.2) */
export const getPrSeenAt = () => read(SEEN);
export const setPrSeenAt = (iso: string) => write(SEEN, iso);
/** The workout whose New PR card was closed with ✕ */
export const getPrCardDismissed = () => read(DISMISSED);
export const setPrCardDismissed = (workoutId: string) => write(DISMISSED, workoutId);
