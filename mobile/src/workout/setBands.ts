/**
 * A routine can plan the bands for an exercise like its kg: the same bands for every set, or each
 * set its own (a ladder: green, then red, then none). Stored as JSON, a list of each set's
 * equipment ids; one entry means every set. Null means the routine plans none, so the sets start
 * from last time's bands.
 */

/** The stored lists, or null when there are none (or anything unreadable). */
export const parseSetBands = (text: string | null): string[][] | null => {
  if (!text) return null;
  try {
    const list: unknown = JSON.parse(text);
    if (!Array.isArray(list) || list.length === 0) return null;
    return list.map(set =>
      Array.isArray(set) ? set.filter((id): id is string => typeof id === "string") : []
    );
  } catch {
    return null;
  }
};

/** The band ids for each of `count` sets, extra sets repeating the last; null when none planned. */
export const bandsFor = (text: string | null, count: number): string[][] | null => {
  const lists = parseSetBands(text);
  if (!lists) return null;
  return Array.from({ length: Math.max(0, count) }, (_, i) => lists[i] ?? lists.at(-1)!);
};

const same = (a: string[], b: string[]) => a.length === b.length && a.every((id, i) => id === b[i]);

/** The text to store for each set's bands: one entry when all match, null when none has a band. */
export const setBandsText = (sets: string[][]): string | null => {
  if (!sets.some(s => s.length)) return null;
  const sorted = sets.map(s => [...s].sort());
  return JSON.stringify(sorted.every(s => same(s, sorted[0])) ? [sorted[0]] : sorted);
};

/**
 * "Green band", "Green band + Red band", or when the sets differ, each run of the same sets with
 * its count ("Green band ×2, none"). Null when no set has a band to show.
 */
export const formatBands = (text: string | null, names: Map<string, string>): string | null => {
  const lists = parseSetBands(text)?.map(set => set.filter(id => names.has(id)));
  if (!lists || !lists.some(s => s.length)) return null;
  const label = (set: string[]) => (set.length ? set.map(id => names.get(id)).join(" + ") : "none");
  if (lists.every(s => same(s, lists[0]))) return label(lists[0]);
  const runs: { set: string[]; count: number }[] = [];
  for (const set of lists) {
    const last = runs.at(-1);
    if (last && same(last.set, set)) last.count++;
    else runs.push({ set, count: 1 });
  }
  return runs.map(r => (r.count > 1 ? `${label(r.set)} ×${r.count}` : label(r.set))).join(", ");
};
