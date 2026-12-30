import { useSyncExternalStore } from "react";

/**
 * One coach mark at a time (roadmap 9 ②): the slot holds the id of the hint on screen, or null.
 * A hint that becomes ready while another holds it waits and tries again when it frees.
 */
let holder: string | null = null;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach(l => l());

/**
 * Takes the slot for `id`. True when it was free or already `id`'s. Checks and sets in one step,
 * so two hints ready in the same render can't both get it.
 */
export const claimHintSlot = (id: string) => {
  if (holder === id) return true;
  if (holder !== null) return false;
  holder = id;
  changed();
  return true;
};

/** Frees the slot, if `id` holds it */
export const releaseHintSlot = (id: string) => {
  if (holder !== id) return;
  holder = null;
  changed();
};

export const hintSlotHolder = () => holder;

export const subscribeHintSlot = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** The id of the hint holding the slot, or null when it is free; redraws on every change */
export const useHintSlot = () => useSyncExternalStore(subscribeHintSlot, hintSlotHolder);
