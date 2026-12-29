import { useSyncExternalStore } from "react";

/**
 * How many Sheets are open across the app, including ones mounted outside the current screen
 * (the bubble ask in the root layout). A screen's coach marks wait while any is (roadmap 9 ②).
 */
let count = 0;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach(l => l());

/** Counts a sheet as open; the returned function is for when it closes */
export const trackOpenSheet = () => {
  count++;
  changed();
  let closed = false;
  return () => {
    if (closed) return;
    closed = true;
    count--;
    changed();
  };
};

export const openSheetCount = () => count;

export const subscribeOpenSheets = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** True while any Sheet is open */
export const useAnySheetOpen = () =>
  useSyncExternalStore(subscribeOpenSheets, () => openSheetCount() > 0);
