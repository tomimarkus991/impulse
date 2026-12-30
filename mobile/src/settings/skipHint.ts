import { Storage } from "expo-sqlite/kv-store";
import { EMPTY_SKIP_HINT, parseSkipHint, type SkipHintState } from "../workout/skipHint";

const KEY = "workout.skipHint";

/** The swipe-to-skip hint's state (workout/skipHint), on this phone */
export const loadSkipHint = (): SkipHintState => {
  try {
    return parseSkipHint(Storage.getItemSync(KEY));
  } catch {
    return EMPTY_SKIP_HINT;
  }
};

export const saveSkipHint = (state: SkipHintState) => {
  try {
    Storage.setItemSync(KEY, JSON.stringify(state));
  } catch {
    // Not saved: the hint may show once more
  }
};
