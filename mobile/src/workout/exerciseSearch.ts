import { PATTERNS, type Pattern, type SelectExercise } from "../db/types";

const byName = (a: SelectExercise, b: SelectExercise) =>
  a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

/** Short forms people type, and the words they stand for */
export const ABBREVIATIONS: Record<string, string> = {
  hspu: "handstand push-up",
  fl: "front lever",
  hs: "handstand",
  hp: "high parallettes",
  lp: "low parallettes",
  db: "dumbbell",
  kb: "kettlebell",
  bb: "barbell",
  rdl: "Romanian deadlift",
};

const words = (text: string) =>
  text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/**
 * Lowercase, one "s" off each word's end, then no spaces or punctuation: "Push-Ups", "pushups"
 * and "push up" all become "pushup", so the spelling of a name doesn't decide whether it's found.
 */
const compactWords = (list: string[]) =>
  list.map(word => (word.length > 2 ? word.replace(/s$/, "") : word)).join("");
const compact = (text: string) => compactWords(words(text));

/**
 * The name as written, and with any short form in it spelled out, so "Wall HSPU" is found by
 * "handstand push-up". Whole words only: "fl" in "floor" is not a front lever.
 */
const keysFor = (name: string) => {
  const list = words(name);
  const keys = [compactWords(list)];
  if (list.some(w => ABBREVIATIONS[w]))
    keys.push(compactWords(list.flatMap(w => (ABBREVIATIONS[w] ? words(ABBREVIATIONS[w]) : [w]))));
  return keys;
};

// Search runs on every keystroke over the whole library, so each name is worked out once
const keyCache = new Map<string, string[]>();
const searchKeys = (name: string) => {
  let keys = keyCache.get(name);
  if (!keys) keyCache.set(name, (keys = keysFor(name)));
  return keys;
};

export const matchesQuery = (name: string, query: string) => {
  const needle = compact(query);
  return !needle || searchKeys(name).some(key => key.includes(needle));
};

/** Short forms typed as whole words, to offer spelling out under the search field */
export const abbreviationsIn = (query: string) =>
  [...new Set(words(query))]
    .filter(w => ABBREVIATIONS[w])
    .map(short => ({ short, long: ABBREVIATIONS[short] }));

/** The query with that short form, wherever it stands as a word, swapped for its words */
export const spellOut = (query: string, short: string) =>
  query.replace(new RegExp(`\\b${short}\\b`, "gi"), ABBREVIATIONS[short]);

export const searchExercises = (
  exercises: SelectExercise[],
  query: string,
  pattern: Pattern | null,
  { includeArchived = false } = {}
) =>
  exercises
    .filter(e => includeArchived || !e.archived)
    .filter(e => !pattern || e.pattern === pattern)
    .filter(e => matchesQuery(e.name, query))
    .sort(byName);

export const groupByPattern = (exercises: SelectExercise[]) =>
  PATTERNS.map(pattern => ({
    pattern,
    items: exercises.filter(e => e.pattern === pattern).sort(byName),
  })).filter(g => g.items.length > 0);
