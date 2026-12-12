import { PATTERNS, type Pattern, type SelectExercise } from "../db/types";
import { STYLE_TAGS, TAG_LABEL, type StyleTag } from "./setTags";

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

/**
 * Words that say how an exercise is done rather than which one it is: "banded pull up" is a
 * pull-up with a band, "explosive push up" a push-up with the Explosive style tag.
 */
export const MODIFIERS: Record<string, "band" | StyleTag> = {
  band: "band",
  banded: "band",
  bands: "band",
  explosive: "explosive",
  plyo: "explosive",
  plyometric: "explosive",
  slow: "slow",
  tempo: "slow",
  eccentric: "slowEccentric",
  negative: "slowEccentric",
  negatives: "slowEccentric",
  paused: "paused",
  pause: "paused",
  partial: "partialRange",
  kipping: "kipping",
};

export type Modifiers = { band: boolean; styles: StyleTag[] };

/** The query without its modifier words, and what those words asked for (styles in tag order). */
export const splitModifiers = (query: string): Modifiers & { rest: string } => {
  const found = new Set<"band" | StyleTag>();
  const rest = query
    .trim()
    .split(/\s+/)
    .filter(word => {
      const m = MODIFIERS[word.toLowerCase().replace(/[^a-z]/g, "")];
      if (m) found.add(m);
      return !m;
    })
    .join(" ");
  return { rest, band: found.has("band"), styles: STYLE_TAGS.filter(t => found.has(t)) };
};

/** "With a band", "Explosive", "Slow, paused, with a band" */
export const modifierLabel = ({ band, styles }: Modifiers) => {
  const parts = [...styles.map(t => TAG_LABEL[t].toLowerCase()), ...(band ? ["with a band"] : [])];
  const text = parts.join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/**
 * For a query with modifier words: the exercises its other words name, to add with the band or
 * style preset. Closest name first (the exact name, then names starting with it). Leaves out what
 * the whole query already finds ("Explosive pull-up") and names that already carry a word for the
 * same modifier ("Band pull-apart" for "banded pull apart").
 */
export const modifierMatches = (
  exercises: SelectExercise[],
  query: string
): { modifiers: Modifiers | null; items: SelectExercise[] } => {
  const { rest, band, styles } = splitModifiers(query);
  if ((!band && !styles.length) || !compact(rest)) return { modifiers: null, items: [] };
  const asked = new Set<string>([...(band ? ["band"] : []), ...styles]);
  const needle = compact(rest);
  const closeness = (name: string) => {
    const key = compact(name);
    return key === needle ? 0 : key.startsWith(needle) ? 1 : 2;
  };
  const items = searchExercises(exercises, rest, null)
    .filter(e => !matchesQuery(e.name, query))
    .filter(e => !words(e.name).some(w => asked.has(MODIFIERS[w])))
    .sort((a, b) => closeness(a.name) - closeness(b.name));
  return { modifiers: { band, styles }, items };
};
