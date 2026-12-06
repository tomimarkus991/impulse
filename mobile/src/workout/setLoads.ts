/**
 * A routine can give each set its own kg (10 / 12.5 / 15) instead of one kg for all. The list is
 * stored as JSON next to the single kg, which keeps the first set's kg for older code and backups.
 * For a bodyweight exercise every kg is added kg.
 */

/** The stored list, or null for one kg for all sets (or anything unreadable). */
export const parseSetLoads = (text: string | null): (number | null)[] | null => {
  if (!text) return null;
  try {
    const list: unknown = JSON.parse(text);
    if (!Array.isArray(list) || list.length === 0) return null;
    return list.map(v => (typeof v === "number" && v > 0 ? v : null));
  } catch {
    return null;
  }
};

/**
 * `loads` at `count` sets: extra sets repeat the last kg, removed sets drop theirs. A set with no
 * kg (a band set) stays empty.
 */
export const resizeLoads = (loads: (number | null)[], count: number): (number | null)[] =>
  Array.from({ length: Math.max(0, count) }, (_, i) =>
    i < loads.length ? loads[i] : (loads.at(-1) ?? null)
  );

/** The kg for each of `count` sets: the per-set list when there is one, else `loadKg` for all. */
export const loadsFor = (
  loadKg: number | null,
  setLoadsKg: string | null,
  count: number
): (number | null)[] => resizeLoads(parseSetLoads(setLoadsKg) ?? [loadKg], count);

/**
 * The columns to save for `loads`: the list plus its first kg, or one kg and no list when every
 * set has the same kg.
 */
export const setLoadsChanges = (loads: (number | null)[]) => {
  const same = loads.every(l => l === loads[0]);
  return {
    loadKg: loads[0] ?? null,
    setLoadsKg: same ? null : JSON.stringify(loads),
  };
};

/** "10/12.5/15" for a per-set list, the one kg as text, or null when there is none. */
export const formatLoads = (loadKg: number | null, setLoadsKg: string | null): string | null => {
  const loads = parseSetLoads(setLoadsKg);
  if (loads && loads.some(l => l !== loads[0])) return loads.map(l => l ?? 0).join("/");
  const kg = loads?.[0] ?? loadKg;
  return kg ? `${kg}` : null;
};
