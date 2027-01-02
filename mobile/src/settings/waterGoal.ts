import { useSyncExternalStore } from "react";
import { Storage } from "expo-sqlite/kv-store";

/**
 * A daily water goal the user typed, in ml, in place of the one from bodyweight (food/water).
 * Null goes back to the goal from weight. Phone-only like the food aim: not synced or backed up.
 */
const KEY = "water.goalMl";

export const getWaterGoal = (): number | null => {
  try {
    const n = Number(Storage.getItemSync(KEY));
    return Number.isInteger(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
};

const listeners = new Set<() => void>();
let current: number | null | undefined;

export const setWaterGoal = (ml: number | null) => {
  current = ml;
  try {
    if (ml == null) Storage.removeItemSync(KEY);
    else Storage.setItemSync(KEY, String(ml));
  } catch {
    // Not saved: back to the saved goal on the next start
  }
  listeners.forEach(l => l());
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const snapshot = () => (current === undefined ? (current = getWaterGoal()) : current);

/** The typed goal (null: from weight), redrawing the caller whenever it changes */
export const useWaterGoal = () => useSyncExternalStore(subscribe, snapshot);
