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

type Keys = {
  /** The whole name compacted, as written and with short forms spelled out */
  whole: string[];
  /** The name compacted from each word on ("Australian pull-up" → "pullup"), for word starts */
  starts: string[];
};

/**
 * The name as written, and with any short form in it spelled out, so "Wall HSPU" is found by
 * "handstand push-up". Whole words only: "fl" in "floor" is not a front lever.
 */
const keysFor = (name: string): Keys => {
  const list = words(name);
  const lists = [list];
  if (list.some(w => ABBREVIATIONS[w]))
    lists.push(list.flatMap(w => (ABBREVIATIONS[w] ? words(ABBREVIATIONS[w]) : [w])));
  return {
    whole: lists.map(compactWords),
    starts: lists.flatMap(l => l.map((_, i) => compactWords(l.slice(i)))),
  };
};

// Search runs on every keystroke over the whole library, so each name is worked out once
const keyCache = new Map<string, Keys>();
const searchKeys = (name: string) => {
  let keys = keyCache.get(name);
  if (!keys) keyCache.set(name, (keys = keysFor(name)));
  return keys;
};

/** Typos forgiven: none under 4 letters typed (too many names would match), 2 from 8 */
const typosAllowed = (needle: string) => (needle.length < 4 ? 0 : needle.length < 8 ? 1 : 2);

/**
 * Fewest letter changes (wrong, missing or extra) that turn `needle` into the start of `key`, so
 * "pullupp" is 1 from "pullupnegative"; with `whole`, into all of `key`. Gives up past `max`.
 */
const typosToStart = (needle: string, key: string, max: number, whole = false) => {
  if (whole && Math.abs(key.length - needle.length) > max) return max + 1;
  const width = Math.min(key.length, needle.length + max);
  let row = Array.from({ length: width + 1 }, (_, j) => j);
  for (let i = 1; i <= needle.length; i++) {
    const next = [i];
    for (let j = 1; j <= width; j++)
      next[j] = Math.min(
        row[j] + 1,
        next[j - 1] + 1,
        row[j - 1] + (needle[i - 1] === key[j - 1] ? 0 : 1)
      );
    if (Math.min(...next) > max) return max + 1;
    row = next;
  }
  if (whole) return row[width];
  // The start may be a little shorter or longer than what was typed
  return Math.min(...row.slice(Math.max(0, needle.length - max)));
};

/**
 * How close a name is to the query, best first. The whole name but for a typo ("pullupp" for
 * Pull-up) comes right after the exact name, and a typo at a word's start beats the query sitting
 * in the middle of a word.
 */
export const MATCH = {
  exact: 0,
  nearExact: 1,
  start: 2,
  wordStart: 3,
  typo: 4,
  contains: 5,
} as const;

/** Without `typos`, a name that would only match through a typo is null */
const scoreNeedle = (name: string, needle: string, typos = true): number | null => {
  const { whole, starts } = searchKeys(name);
  if (whole.some(key => key === needle)) return MATCH.exact;
  const max = typos ? typosAllowed(needle) : 0;
  if (max && whole.some(key => typosToStart(needle, key, max, true) <= max)) return MATCH.nearExact;
  if (whole.some(key => key.startsWith(needle))) return MATCH.start;
  if (starts.some(key => key.startsWith(needle))) return MATCH.wordStart;
  // Typos only at a word's start: "pul up" finds Pull-up, but a 4-letter typo doesn't match
  // half the library from the middle of words
  if (max && starts.some(key => typosToStart(needle, key, max) <= max)) return MATCH.typo;
  return whole.some(key => key.includes(needle)) ? MATCH.contains : null;
};

/** How close `name` is to `query` (see MATCH); an empty query matches everything as exact. */
export const matchScore = (name: string, query: string) => {
  const needle = compact(query);
  return needle ? scoreNeedle(name, needle) : MATCH.exact;
};

export const matchesQuery = (name: string, query: string) => matchScore(name, query) != null;

/**
 * The items that match `query`, each with its score. Typos count only when no name is exactly the
 * query and fewer than TYPO_BELOW start with it (or have a word that does): "pullupp" finds
 * Pull-up, but "pullup" doesn't also bring Band pull-apart. Typos are only worked out then, since
 * they're the slow part.
 */
export const scoredMatches = <T extends { name: string }>(items: T[], query: string) => {
  const needle = compact(query);
  const score = (typos: boolean) =>
    items.flatMap(item => {
      const s = needle ? scoreNeedle(item.name, needle, typos) : MATCH.exact;
      return s == null ? [] : [{ item, score: s }];
    });
  const plain = score(false);
  const strong = plain.filter(s => s.score <= MATCH.wordStart);
  return strong.length >= TYPO_BELOW || strong.some(s => s.score === MATCH.exact)
    ? plain
    : score(true);
};

/** Enough real matches to fill the Best match row: typos would only add noise */
const TYPO_BELOW = 4;

/** The items that match `query`, in their own order (see scoredMatches for typos) */
export const filterByQuery = <T extends { name: string }>(items: T[], query: string) =>
  scoredMatches(items, query).map(s => s.item);

/**
 * The closest names to a typed query, for the top of the list: by how they match, then the
 * shortest name (Pull-up before Pull-up negative), then by name. Empty without a query.
 */
export const bestMatches = <T extends { name: string }>(items: T[], query: string, max = 4) => {
  if (!compact(query)) return [];
  return scoredMatches(items, query)
    .map(({ item, score }) => ({ item, score, length: compact(item.name).length }))
    .sort(
      (a, b) =>
        a.score - b.score ||
        a.length - b.length ||
        a.item.name.localeCompare(b.item.name, undefined, { sensitivity: "base" })
    )
    .slice(0, max)
    .map(r => r.item);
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
  filterByQuery(
    exercises
      .filter(e => includeArchived || !e.archived)
      .filter(e => !pattern || e.pattern === pattern),
    query
  ).sort(byName);

export const groupByPattern = (exercises: SelectExercise[]) =>
  PATTERNS.map(pattern => ({
    pattern,
    items: exercises.filter(e => e.pattern === pattern).sort(byName),
  })).filter(g => g.items.length > 0);

/**
 * Words that say how an exercise is done rather than which one it is: "banded pull up" is a
 * pull-up with a band, "weighted dip" a dip with added weight, "explosive push up" a push-up with
 * the Explosive style tag.
 */
export const MODIFIERS: Record<string, "band" | "weighted" | StyleTag> = {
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
  // A bodyweight exercise with weight added: the set's added-weight card holds the kg
  weighted: "weighted",
  loaded: "weighted",
};

export type Modifiers = { band: boolean; weighted: boolean; styles: StyleTag[] };

/** The query without its modifier words, and what those words asked for (styles in tag order). */
export const splitModifiers = (query: string): Modifiers & { rest: string } => {
  const found = new Set<"band" | "weighted" | StyleTag>();
  const rest = query
    .trim()
    .split(/\s+/)
    .filter(word => {
      const m = MODIFIERS[word.toLowerCase().replace(/[^a-z]/g, "")];
      if (m) found.add(m);
      return !m;
    })
    .join(" ");
  return {
    rest,
    band: found.has("band"),
    weighted: found.has("weighted"),
    styles: STYLE_TAGS.filter(t => found.has(t)),
  };
};

/** "With a band", "Weighted", "Slow, paused, with a band" */
export const modifierLabel = ({ band, weighted, styles }: Modifiers) => {
  const parts = [
    ...styles.map(t => TAG_LABEL[t].toLowerCase()),
    ...(weighted ? ["weighted"] : []),
    ...(band ? ["with a band"] : []),
  ];
  const text = parts.join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/**
 * For a query with modifier words: the exercises its other words name, to add with the band or
 * style preset. Closest name first (the exact name, then names starting with it). Leaves out what
 * the whole query already finds ("Explosive pull-up") and names that already carry a word for the
 * same modifier ("Band pull-apart" for "banded pull apart"). Weighted offers only bodyweight
 * exercises: the others already carry a weight.
 */
export const modifierMatches = (
  exercises: SelectExercise[],
  query: string
): { modifiers: Modifiers | null; items: SelectExercise[] } => {
  const { rest, band, weighted, styles } = splitModifiers(query);
  if ((!band && !weighted && !styles.length) || !compact(rest))
    return { modifiers: null, items: [] };
  const asked = new Set<string>([
    ...(band ? ["band"] : []),
    ...(weighted ? ["weighted"] : []),
    ...styles,
  ]);
  const needle = compact(rest);
  const closeness = (name: string) => {
    const key = compact(name);
    return key === needle ? 0 : key.startsWith(needle) ? 1 : 2;
  };
  const items = searchExercises(exercises, rest, null)
    .filter(e => !matchesQuery(e.name, query))
    .filter(e => !words(e.name).some(w => asked.has(MODIFIERS[w])))
    .filter(e => !weighted || e.loadStyle === "bodyweight")
    .sort((a, b) => closeness(a.name) - closeness(b.name));
  return { modifiers: { band, weighted, styles }, items };
};

/**
 * The search, or when the whole query finds nothing, the search without its modifier words: so
 * "band shoulder press" still finds Shoulder press where no band can be added with it.
 */
export const searchWithModifiers = (exercises: SelectExercise[], query: string) => {
  const hits = searchExercises(exercises, query, null);
  if (hits.length) return hits;
  const { rest, band, weighted, styles } = splitModifiers(query);
  if ((!band && !weighted && !styles.length) || !compact(rest)) return hits;
  return searchExercises(exercises, rest, null);
};
