import { Storage } from "expo-sqlite/kv-store";

const KEY = "onboarding.done";

/**
 * Whether the first-launch steps are behind the user. A store that can't be read counts as done,
 * so nobody gets stuck in the flow.
 */
export const isOnboardingDone = () => {
  try {
    return Storage.getItemSync(KEY) === "1";
  } catch {
    return true;
  }
};

/** Leaving the flow's last screen, either way, or an install that already has workouts */
export const markOnboardingDone = () => {
  try {
    Storage.setItemSync(KEY, "1");
  } catch {
    // Not saved: the flow shows once more next launch
  }
};
