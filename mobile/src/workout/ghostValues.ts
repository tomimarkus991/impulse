import type { HistoryEntry, SetDraft } from "./types";

const latestFirst = (a: HistoryEntry, b: HistoryEntry) => b.startedAt.localeCompare(a.startedAt);

/**
 * The entry ghost values come from: the latest finished entry with at least one set,
 * preferring the same preset. History must contain finished sessions only.
 */
export const pickLastEntry = (
  history: HistoryEntry[],
  presetId: number | null
): HistoryEntry | null => {
  const withSets = history.filter(e => e.sets.length > 0).sort(latestFirst);
  return withSets.find(e => presetId != null && e.presetId === presetId) ?? withSets[0] ?? null;
};

/**
 * One ghost per row. Rows = planned sets, or last time's count for an added exercise.
 * Extra planned rows repeat last time's final set; null means an empty row.
 */
export const ghostSets = (last: SetDraft[], plannedSets: number): (SetDraft | null)[] => {
  const rows = plannedSets > 0 ? plannedSets : last.length;
  return Array.from({ length: rows }, (_, i) => last[i] ?? last[last.length - 1] ?? null);
};
