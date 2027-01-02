import { useSyncExternalStore } from "react";
import { Storage } from "expo-sqlite/kv-store";
import { FOOD_AIMS, type FoodAim } from "../food/targets";

/** The Food today card's aim (food/targets). Phone-only: not synced or backed up. Keep until picked. */
const KEY = "food.aim";

export const getFoodAim = (): FoodAim => {
  try {
    const saved = Storage.getItemSync(KEY);
    return FOOD_AIMS.includes(saved as FoodAim) ? (saved as FoodAim) : "keep";
  } catch {
    return "keep";
  }
};

const listeners = new Set<() => void>();
let current: FoodAim | null = null;

export const setFoodAim = (aim: FoodAim) => {
  current = aim;
  try {
    Storage.setItemSync(KEY, aim);
  } catch {
    // Not saved: back to the saved aim on the next start
  }
  listeners.forEach(l => l());
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const snapshot = () => (current ??= getFoodAim());

/** The aim, redrawing the caller whenever it changes. */
export const useFoodAim = () => useSyncExternalStore(subscribe, snapshot);
