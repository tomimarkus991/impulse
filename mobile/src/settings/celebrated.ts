import { Storage } from "expo-sqlite/kv-store";

const KEY = "achievements.celebrated";

/**
 * The quiet badges already celebrated on this phone (spec 4), or null if never saved: the first
 * run after the update, or a fresh install. Unreadable counts as never saved.
 */
export const getCelebrated = (): string[] | null => {
  try {
    const raw = Storage.getItemSync(KEY);
    if (raw == null) return null;
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : null;
  } catch {
    return null;
  }
};

export const setCelebrated = (ids: string[]) => {
  try {
    Storage.setItemSync(KEY, JSON.stringify(ids));
  } catch {
    // Not saved: the next app open marks them again, without playing (first run rule)
  }
};
