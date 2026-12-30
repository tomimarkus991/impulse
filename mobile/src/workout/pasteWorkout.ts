/**
 * Paste a workout: a list copied from a post ("1. Glute Bridge 10 reps") read into rows, and each
 * row's name matched to an exercise. Plain rules, no network: what they can't read is left for
 * the review screen to fix.
 */

export type PastedRow = {
  /** Its line in the pasted text, from 1 */
  line: number;
  name: string;
  sets: number | null;
  unit: "reps" | "seconds" | null;
  min: number | null;
  max: number | null;
  /** "each leg", "per side", "12/arm" */
  perSide: boolean;
};

const BULLET = /^\s*(?:\d+\s*[.)]|[-•*–·])\s*/;
const SIDE = /\b(?:each|per|a)\s+(?:leg|arm|side)s?\b|\/\s*(?:leg|arm|side)s?\b/i;
const SETS_X = /(\d+)\s*[x×]\s*(\d+)(?:\s*[-–]\s*(\d+))?/i;
const SETS_OF = /(\d+)\s*sets?\s*(?:of|x)?\s*(\d+)(?:\s*[-–]\s*(\d+))?/i;
const AMOUNT =
  /(\d+)(?:\s*[-–]\s*(\d+))?\s*(reps?|repetitions?|seconds?|secs?|s|minutes?|mins?|m)?\b/i;
const UNIT_AFTER = /^\s*(reps?|repetitions?|seconds?|secs?|s|minutes?|mins?|m)\b/i;

const unitOf = (word: string | undefined) => {
  const w = (word ?? "").toLowerCase();
  if (w.startsWith("m")) return { unit: "seconds" as const, times: 60 };
  if (w.startsWith("s")) return { unit: "seconds" as const, times: 1 };
  return { unit: "reps" as const, times: 1 };
};

/** The name left once the amounts are cut out: no emoji, no dangling ":" or "-". */
const cleanName = (s: string) =>
  s
    .replace(/[^\p{L}\p{N}\s'/-]/gu, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s:/-]+|[\s:/-]+$/g, "")
    .trim();

const parseLine = (raw: string, line: number): PastedRow | null => {
  let text = raw.replace(BULLET, "");
  const perSide = SIDE.test(text);
  text = text.replace(SIDE, " ");

  let sets: number | null = null;
  let min: number | null = null;
  let max: number | null = null;
  let unit: PastedRow["unit"] = null;
  const cut = (m: RegExpMatchArray) => {
    text = text.slice(0, m.index) + " " + text.slice(m.index! + m[0].length);
  };

  const setsMatch = text.match(SETS_X) ?? text.match(SETS_OF);
  if (setsMatch) {
    sets = Number(setsMatch[1]);
    cut(setsMatch);
    const rest = text.slice(setsMatch.index!);
    const u = unitOf(rest.match(UNIT_AFTER)?.[1]);
    if (rest.match(UNIT_AFTER))
      text = text.slice(0, setsMatch.index) + rest.replace(UNIT_AFTER, " ");
    unit = u.unit;
    min = Number(setsMatch[2]) * u.times;
    max = Number(setsMatch[3] ?? setsMatch[2]) * u.times;
  } else {
    const m = text.match(AMOUNT);
    if (m) {
      const u = unitOf(m[3]);
      unit = u.unit;
      min = Number(m[1]) * u.times;
      max = Number(m[2] ?? m[1]) * u.times;
      cut(m);
    }
  }
  text = text.replace(/\b(?:reps?|sets?|seconds?|secs?|hold)\b/gi, " ");

  const name = cleanName(text);
  if (!name) return null;
  return { line, name, sets, unit, min, max, perSide };
};

/** Each non-blank line with a name, as a row; amounts it can't read stay null. */
export const parsePastedWorkout = (text: string): PastedRow[] =>
  text.split(/\r?\n/).flatMap((raw, i) => (raw.trim() ? (parseLine(raw, i + 1) ?? []) : []));

const tokensOf = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    // Plurals: "taps" is "tap", "ups" is "up"
    .map(t => (t.length >= 3 && t.endsWith("s") && !t.endsWith("ss") ? t.slice(0, -1) : t));

const scoreOf = (pasted: string[], candidate: string[]) => {
  if (!candidate.length || !pasted.length) return 0;
  if (pasted.join("") === candidate.join("")) return 1;
  const has = (set: string[], t: string) => set.includes(t);
  // The exercise's whole name inside the pasted one ("Bent knee Dead bug" has "Dead Bug")
  if (candidate.every(t => has(pasted, t))) return 0.8 + 0.01 * candidate.length;
  // The pasted name inside the exercise's ("Shoulder taps" in "Plank shoulder tap")
  if (pasted.every(t => has(candidate, t))) return 0.5 + (0.3 * pasted.length) / candidate.length;
  return 0;
};

/** Under this, no match: the review screen asks the user to pick one. */
const MIN_SCORE = 0.65;

/**
 * The exercise a pasted name means: the same name (case, hyphens and plurals aside), else the
 * one whose whole name is in it, else the one it's part of. Archived exercises are left out.
 * Null when nothing is close enough.
 */
export const matchExercise = <E extends { id: string; name: string; archived?: boolean | null }>(
  name: string,
  exercises: E[]
): E | null => {
  const pasted = tokensOf(name);
  let best: E | null = null;
  let bestScore = 0;
  for (const e of exercises) {
    if (e.archived) continue;
    const s = scoreOf(pasted, tokensOf(e.name));
    if (s > bestScore) {
      best = e;
      bestScore = s;
    }
  }
  return bestScore >= MIN_SCORE ? best : null;
};

/** The review row's amount: "3 × 8–12 reps · each side", "30 s", or null when none was read. */
export const amountLabel = (r: Pick<PastedRow, "sets" | "unit" | "min" | "max" | "perSide">) => {
  if (r.min == null && r.sets == null) return r.perSide ? "each side" : null;
  const range =
    r.min == null ? null : r.max != null && r.max !== r.min ? `${r.min}–${r.max}` : `${r.min}`;
  const amount = range && (r.unit === "seconds" ? `${range} s` : `${range} reps`);
  const main = r.sets ? (amount ? `${r.sets} × ${amount}` : `${r.sets} sets`) : amount;
  return [main, r.perSide && "each side"].filter(Boolean).join(" · ");
};
