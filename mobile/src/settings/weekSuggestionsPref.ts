import { useSyncExternalStore } from "react";
import { Storage } from "expo-sqlite/kv-store";

/** Whether the calendar drafts next week (workout/nextWeekDraft). On until the user turns it off. */
const KEY = "calendar.weekSuggestions";

export const getWeekSuggestions = (): boolean => {
  try {
    return Storage.getItemSync(KEY) !== "off";
  } catch {
    return true;
  }
};

// The week page and Settings both redraw when either changes it
const listeners = new Set<() => void>();
let current: boolean | null = null;

export const setWeekSuggestions = (on: boolean) => {
  current = on;
  try {
    Storage.setItemSync(KEY, on ? "on" : "off");
  } catch {
    // Not saved: back to the saved value on the next start
  }
  listeners.forEach(l => l());
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const snapshot = () => (current ??= getWeekSuggestions());

/** The week suggestions switch, redrawing the caller whenever it changes. */
export const useWeekSuggestions = () => useSyncExternalStore(subscribe, snapshot);
