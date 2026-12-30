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

/** "Set for all": null sets, reps or seconds keep what was pasted; rest is for every row. */
export type ForAll = {
  sets: number | null;
  reps: number | null;
  seconds: number | null;
  restSec: number | null;
};

export const DEFAULT_FOR_ALL: ForAll = { sets: null, reps: null, seconds: null, restSec: 60 };

/** Sets when none were pasted and none set for all, as an exercise added from the picker */
const START_SETS = 3;

/** What a row is added with, and what of the pasted line isn't used and why. */
export type RowPlan = {
  sets: number;
  targetMin: number | null;
  targetMax: number | null;
  restSec: number | null;
  /** "reps" or "seconds": what the target counts */
  unit: "reps" | "seconds";
  perSide: boolean;
  /** A run or a sport in minutes: one block, no target or rest */
  block: boolean;
  /** The pasted part that isn't used: "10 reps isn't used: this one is timed" */
  unused: string | null;
};

type PlanExercise = { name: string; kind: string; perSide: boolean | null };
type PlanRow = Pick<PastedRow, "sets" | "unit" | "min" | "max" | "perSide">;

const pastedAmount = (r: PlanRow) =>
  r.min == null
    ? null
    : `${r.max != null && r.max !== r.min ? `${r.min}–${r.max}` : r.min} ${r.unit === "seconds" ? "s" : "reps"}`;

/**
 * The single source for a pasted row: the review screen shows it and the routine gets it.
 * Sets: set for all, else pasted, else 3. Target: a rep exercise takes reps set for all, else the
 * pasted reps, else 8–12; a timed one takes seconds set for all, else the pasted seconds, else none. An amount in the other unit, and
 * "each side" on an exercise that isn't done per side, are named as not used. A run or a sport
 * in minutes is one block with no target and no rest, as when added from the picker.
 */
export const planRow = (exercise: PlanExercise, row: PlanRow, forAll: ForAll): RowPlan => {
  const perSide = !!exercise.perSide;
  const sideNote =
    row.perSide && !perSide
      ? `"each side" isn't used: ${exercise.name} counts both sides together`
      : null;
  if (exercise.kind !== "reps" && exercise.kind !== "time") {
    const amount = pastedAmount(row);
    return {
      sets: 1,
      targetMin: null,
      targetMax: null,
      restSec: null,
      unit: "seconds",
      perSide,
      block: true,
      unused:
        amount || row.sets ? "Sets and amounts aren't used: it's done as one block" : sideNote,
    };
  }
  const sets = Math.min(forAll.sets ?? row.sets ?? START_SETS, 10);
  const reps = exercise.kind === "reps";
  const fits = row.min != null && row.unit === (reps ? "reps" : "seconds");
  const target =
    reps && forAll.reps != null
      ? { targetMin: forAll.reps, targetMax: forAll.reps }
      : !reps && forAll.seconds != null
        ? { targetMin: forAll.seconds, targetMax: forAll.seconds }
        : fits
          ? { targetMin: row.min, targetMax: row.max ?? row.min }
          : reps
            ? { targetMin: 8, targetMax: 12 }
            : { targetMin: null, targetMax: null };
  const amount = pastedAmount(row);
  const unused =
    amount && !fits
      ? `${amount} isn't used: ${exercise.name} counts ${reps ? "reps" : "seconds"}`
      : sideNote;
  return {
    sets,
    ...target,
    restSec: forAll.restSec,
    unit: reps ? "reps" : "seconds",
    perSide,
    block: false,
    unused,
  };
};

/** The row's label as it goes in: "3 × 8–12 reps · each side", "2 × 30 s", "3 sets", "1 block". */
export const planLabel = (p: RowPlan) => {
  if (p.block) return "1 block";
  const range =
    p.targetMin == null
      ? null
      : p.targetMax != null && p.targetMax !== p.targetMin
        ? `${p.targetMin}–${p.targetMax}`
        : `${p.targetMin}`;
  const main = range
    ? `${p.sets} × ${range} ${p.unit === "seconds" ? "s" : "reps"}`
    : `${p.sets} sets`;
  return [main, p.perSide && "each side"].filter(Boolean).join(" · ");
};
