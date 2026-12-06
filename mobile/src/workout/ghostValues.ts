import { defaultSegments } from "./planWorkout";
import type { BandUse } from "../db/types";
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
 * The routine's kg replaces each set's starting kg (a drop's lighter kg stays): one kg for every
 * row, or a list with each row's own. The routine's bands (each row's band ids, see setBands) replace
 * the starting bands the same way. A row without history but with a kg or band starts from `blank`.
 */
export const ghostSets = (
  last: SetDraft[],
  plannedSets: number,
  loads: number | null | (number | null)[] = null,
  blank: SetDraft | null = null,
  bands: string[][] | null = null
): (SetDraft | null)[] => {
  const rows = plannedSets > 0 ? plannedSets : last.length;
  return Array.from({ length: rows }, (_, i) => {
    const loadKg = Array.isArray(loads) ? (loads[i] ?? null) : loads;
    const bandIds = bands?.[i] ?? null;
    const from = last[i] ?? last[last.length - 1];
    const planned = loadKg != null || !!bandIds?.length;
    const base = from ? singleBands(from) : planned ? blank : null;
    if (!base) return null;
    // A band and kg don't mix in a routine, so a row planned with only one drops last time's other:
    // last time's +6 kg doesn't stay on a row now planned with a band, nor an old band on planned kg
    const kgOnly = loadKg != null && !bandIds?.length;
    const bandsOnly = loadKg == null && !!bandIds?.length;
    const loaded = bandsOnly ? replaceLoad(base, null) : withLoad(base, loadKg);
    return withBands(loaded, kgOnly ? [] : bandIds);
  });
};

const bandKey = (bands: BandUse[]) =>
  bands
    .map(b => b.equipmentId)
    .sort()
    .join();

/** The set with `ids` in place of its starting bands; a drop with its own bands keeps them. */
export const withBands = (set: SetDraft, ids: string[] | null): SetDraft => {
  if (ids == null) return set;
  const start = bandKey(set.segments[0]?.bands ?? []);
  const bands = ids.map(equipmentId => ({ equipmentId, wraps: 1 as const }));
  return {
    ...set,
    segments: set.segments.map((seg, i) =>
      i === 0 || bandKey(seg.bands) === start ? { ...seg, bands } : seg
    ),
  };
};

const withLoad = (set: SetDraft, loadKg: number | null): SetDraft =>
  loadKg == null ? set : replaceLoad(set, loadKg);

/** The set's starting kg set to `loadKg` (null empties it); a drop's lighter kg stays. */
export const replaceLoad = (set: SetDraft, loadKg: number | null): SetDraft => {
  const start = set.segments[0]?.loadKg ?? null;
  return {
    ...set,
    segments: set.segments.map((seg, i) =>
      i === 0 || seg.loadKg === start ? { ...seg, loadKg } : seg
    ),
  };
};

/**
 * A set to open the editor with: `draft` (a copy of an earlier set, or null for a blank one) at the
 * routine's kg. Null stays null when the routine has no kg.
 */
export const draftWithLoad = (
  draft: SetDraft | null,
  perSide: boolean,
  loadKg: number | null
): SetDraft | null => {
  if (loadKg == null) return draft;
  return withLoad(draft ?? { warmup: false, segments: defaultSegments(perSide) }, loadKg);
};

/** The kg a past session started with: its first work set's, or null when it had none. */
export const startingLoad = (sets: SetDraft[]): number | null =>
  sets.find(s => !s.warmup)?.segments.find(seg => seg.loadKg != null)?.loadKg ?? null;

/**
 * A past set with every band used once. Bands are now just on or off; an old set saved with a
 * band doubled (`wraps: 2`) mustn't bring the double into a new set.
 */
export const singleBands = (set: SetDraft): SetDraft => ({
  ...set,
  segments: set.segments.map(seg => ({
    ...seg,
    bands: seg.bands.map(b => ({ ...b, wraps: 1 as const })),
  })),
});
