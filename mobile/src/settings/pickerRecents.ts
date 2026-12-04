import { Storage } from "expo-sqlite/kv-store";
import {
  parseRecents,
  pushRecent,
  RECENT_EXERCISES_MAX,
  RECENT_SEARCHES_MAX,
} from "../workout/recents";

const EXERCISES_KEY = "picker.recentExercises";
const SEARCHES_KEY = "picker.recentSearches";

const read = (key: string) => {
  try {
    return parseRecents(Storage.getItemSync(key));
  } catch {
    return [];
  }
};

const push = (key: string, item: string, max: number) => {
  const next = pushRecent(read(key), item, max);
  try {
    Storage.setItemSync(key, JSON.stringify(next));
  } catch {
    // Not saved: the list just doesn't remember this one
  }
  return next;
};

export const getRecentExerciseIds = () => read(EXERCISES_KEY);
export const getRecentSearches = () => read(SEARCHES_KEY);
export const rememberExercise = (id: string) => push(EXERCISES_KEY, id, RECENT_EXERCISES_MAX);
export const rememberSearch = (query: string) => push(SEARCHES_KEY, query, RECENT_SEARCHES_MAX);
