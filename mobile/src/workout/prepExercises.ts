import type { LayoutItem } from "./templateLayout";
import { sortLayout } from "./templateLayout";

/**
 * Warm-ups for one exercise, done right before it: exercise id → its warm-up's id. A routine
 * with the exercise suggests its warm-up until it has one.
 */
export const PREP_FOR: Record<string, string> = {
  // Dip → Dip shrug
  "4fe5cf00-ac7e-4f09-9257-981be6ab5567": "23c5b0de-e2b6-4355-9c66-31d5d35a2859",
  // Pull-up → Scapular pull-up
  "9b41d6e8-b97a-4ce0-8553-d35f21b20e7e": "69d8661b-9ba3-442e-bc31-ea51444fdb6c",
  // Push-up → Scapular push-up
  "b251c0be-5b58-488e-855c-dd8c68fd417c": "91c06ea3-d028-4ac4-a656-645727c1f2cd",
};

type PrepItem = LayoutItem & { exerciseId: string };

export type PrepSuggestion = {
  /** The routine item the warm-up goes right before (a superset's first member) */
  itemId: string;
  exerciseId: string;
  prepId: string;
};

/**
 * One suggestion per exercise outside Warm-up that has a warm-up the routine doesn't hold yet
 * (in any section), at its first appearance; `hidden` holds exercises the user dismissed.
 */
export const prepSuggestions = (items: PrepItem[], hidden: string[] = []): PrepSuggestion[] => {
  const inRoutine = new Set(items.map(i => i.exerciseId));
  const seen = new Set<string>();
  return sortLayout(items).flatMap(i => {
    const prepId = PREP_FOR[i.exerciseId];
    if (i.section === "warmup" || !prepId || inRoutine.has(prepId) || hidden.includes(i.exerciseId))
      return [];
    if (seen.has(i.exerciseId)) return [];
    seen.add(i.exerciseId);
    // In a superset, the warm-up goes before the whole card: its first member
    const start = i.supersetGroup
      ? sortLayout(items).find(x => x.section === i.section && x.supersetGroup === i.supersetGroup)!
      : i;
    return [{ itemId: start.id, exerciseId: i.exerciseId, prepId }];
  });
};

/** Whether an item is the warm-up of the next item in its section (it then shows a flame). */
export const isPrepBefore = (items: PrepItem[], id: string) => {
  const item = items.find(i => i.id === id);
  if (!item) return false;
  // The next card: past the rest of the item's own superset, if it is in one
  const next = sortLayout(items.filter(i => i.section === item.section)).find(
    i =>
      i.position > item.position && !(item.supersetGroup && i.supersetGroup === item.supersetGroup)
  );
  return !!next && PREP_FOR[next.exerciseId] === item.exerciseId;
};
