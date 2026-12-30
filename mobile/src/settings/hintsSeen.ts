import { useSyncExternalStore } from "react";
import { Storage } from "expo-sqlite/kv-store";
import type { HintId as CoachMarkId, TutorialDotId } from "../workout/hints";

/** A coach mark or a tutorial dot: both are kept in one seen list */
type HintId = CoachMarkId | TutorialDotId;

const KEY = "hints.seen";
/** Piece ③'s swipe-to-skip hint keeps its own state; Reset hints clears it too */
const SKIP_HINT_KEY = "workout.skipHint";

/** The stored list: a JSON array of hint ids. Missing or broken reads as none seen */
export const parseHintsSeen = (raw: string | null): string[] => {
  try {
    const v: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? v.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
};

const read = () => {
  try {
    return parseHintsSeen(Storage.getItemSync(KEY));
  } catch {
    return [];
  }
};

// Read once, then kept here: every screen asks on each render, and all of them redraw on a change
let current: readonly string[] | null = null;
const seenList = () => (current ??= read());
const listeners = new Set<() => void>();
const changed = () => listeners.forEach(l => l());

export const isHintSeen = (id: HintId) => seenList().includes(id);

export const markHintsSeen = (ids: readonly HintId[]) => {
  const before = seenList();
  const fresh = ids.filter(id => !before.includes(id));
  if (!fresh.length) return;
  current = [...before, ...fresh];
  try {
    Storage.setItemSync(KEY, JSON.stringify(current));
  } catch {
    // Not saved: the hint may show once more after the app restarts
  }
  changed();
};

export const markHintSeen = (id: HintId) => markHintsSeen([id]);

/** Settings' Reset hints: every coach mark and tutorial dot, and piece ③'s skip hint, show again */
export const resetHints = () => {
  current = [];
  // One try each, so a failed first key still clears the second
  for (const key of [KEY, SKIP_HINT_KEY]) {
    try {
      Storage.removeItemSync(key);
    } catch {
      // Not cleared: they show again until the app restarts
    }
  }
  changed();
};

export const subscribeHintsSeen = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** Whether the hint was seen, redrawing when any screen marks it or Reset hints runs */
export const useHintSeen = (id: HintId) =>
  useSyncExternalStore(subscribeHintsSeen, () => isHintSeen(id));
