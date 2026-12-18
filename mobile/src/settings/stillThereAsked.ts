import { Storage } from "expo-sqlite/kv-store";

const KEY = "bodyLog.stillThereAskedOn";

/** The day (yyyy-MM-dd) the "Still there?" sheet last showed on this phone; null before the first */
export const stillThereAskedOn = (): string | null => {
  try {
    return Storage.getItemSync(KEY);
  } catch {
    return null;
  }
};

export const setStillThereAskedOn = (day: string) => {
  try {
    Storage.setItemSync(KEY, day);
  } catch {
    // Not saved: the sheet asks again on the next open
  }
};
