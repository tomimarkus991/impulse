/** Recent exercises and searches in the exercise picker: newest first, no repeats, capped. */

export const RECENT_EXERCISES_MAX = 8;
export const RECENT_SEARCHES_MAX = 6;
/** Shown before "Show more": one row of two cards */
export const RECENT_FOLDED = 2;

/** Puts `item` first, drops an older copy (searches match ignoring case) and keeps `max`. */
export const pushRecent = (list: string[], item: string, max: number) => {
  const value = item.trim();
  if (!value) return list;
  const key = value.toLowerCase();
  return [value, ...list.filter(x => x.toLowerCase() !== key)].slice(0, max);
};

export const parseRecents = (raw: string | null): string[] => {
  try {
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter(x => typeof x === "string") : [];
  } catch {
    return [];
  }
};

/** The recent ids still in the library, in recent order; archived ones drop out. */
export const recentExercises = <T extends { id: string; archived?: boolean | null }>(
  ids: string[],
  exercises: T[]
) => {
  const byId = new Map(exercises.map(e => [e.id, e]));
  return ids.map(id => byId.get(id)).filter((e): e is T => !!e && !e.archived);
};
