import { isWarmup } from "../../db/seed/library";
import type { Pattern } from "../../db/types";
import { suggestedPatterns } from "../exerciseSuggestions";
import { PATTERN_LABEL } from "../labels";
import type { ProgressExercise, ProgressSet } from "./types";
import { adviceItems, rangeText, targetOf } from "./weeklyGuide";
import type { PatternRow } from "./weeklyVolume";

/** A routine Add can write to (not archived, not Rest, not a warm-up routine), with its rows. */
export type SuggestionRoutine = {
  id: number;
  title: string;
  color: string;
  /** Its latest finished workout's start, ISO; null if never trained */
  trainedAt: string | null;
  rows: { exerciseId: string; section: string; sets: number; groupId: string | null }[];
};

/** One short pattern of the week, and what to add for it (spec §2, §3). */
export type Suggestion = {
  pattern: string;
  /** The week's working sets */
  sets: number;
  /** Sets short of the range's minimum, rounded up */
  gap: number;
  /** The mean of the 4 weeks before */
  avg: number;
  /** How many of the 4 weeks before were also under the minimum */
  underWeeks: number;
  range: string;
  /** Sets to add: the gap, at most 4 */
  n: number;
  exercise: { id: string; name: string; lastDone: string | null } | null;
  routine: { id: number; title: string } | null;
  /** The exercise is already a plain row of the routine, so Add raises its sets */
  inRoutine: boolean;
};

export type WeekItem = { kind: "card"; card: Suggestion } | { kind: "line"; text: string };

const MAX_SETS = 4;

// Patterns that train the same thing, so a routine full of pull-ups is the place for rows
const FAMILY: Partial<Record<Pattern, string>> = {
  vertical_pull: "pull",
  horizontal_pull: "pull",
  straight_arm: "pull",
  vertical_push: "push",
  horizontal_push: "push",
  legs: "legs",
  core: "core",
  wrist_forearm: "wrist",
  mobility: "mobility",
};
const familyOf = (pattern: string | undefined) =>
  pattern ? FAMILY[pattern as Pattern] : undefined;

// Whole sets read better than 3.8: round to the nearest, and a little above 0 is "under 1", not 0
const usual = (avg: number) => {
  const sets = Math.round(avg);
  return sets === 0 ? "under 1" : `${sets}`;
};
const label = (p: string) => PATTERN_LABEL[p as Pattern] ?? p;

/** The exercise of the pattern logged last (log results don't count), else the library's first. */
const pickExercise = (
  pattern: string,
  sets: ProgressSet[],
  exercises: Map<string, ProgressExercise>,
  seedOrder: ReadonlyMap<string, number>
): Suggestion["exercise"] => {
  let latest: ProgressSet | null = null;
  for (const s of sets) {
    if (s.source === "log") continue;
    const e = exercises.get(s.exerciseId);
    if (!e || e.archived || e.pattern !== pattern) continue;
    if (!latest || s.startedAt > latest.startedAt) latest = s;
  }
  if (latest) {
    const e = exercises.get(latest.exerciseId)!;
    return { id: e.id, name: e.name, lastDone: latest.startedAt };
  }
  const [first] = [...exercises.values()]
    .filter(e => !e.archived && e.pattern === pattern && seedOrder.has(e.id) && !isWarmup(e.id))
    .sort((a, b) => seedOrder.get(a.id)! - seedOrder.get(b.id)!);
  return first ? { id: first.id, name: first.name, lastDone: null } : null;
};

/** The routine with the most sets of the pattern's family, then a matching title, then the latest trained. */
const pickRoutine = (
  pattern: string,
  routines: SuggestionRoutine[],
  exercises: Map<string, ProgressExercise>
) => {
  const family = familyOf(pattern);
  const score = (r: SuggestionRoutine) =>
    r.rows
      .filter(
        x => x.section !== "warmup" && familyOf(exercises.get(x.exerciseId)?.pattern) === family
      )
      .reduce((n, x) => n + x.sets, 0);
  const named = (r: SuggestionRoutine) =>
    suggestedPatterns(r.title)?.includes(pattern as Pattern) ? 1 : 0;
  return (
    [...routines].sort(
      (a, b) =>
        score(b) - score(a) ||
        named(b) - named(a) ||
        (b.trainedAt ?? "").localeCompare(a.trainedAt ?? "") ||
        a.id - b.id
    )[0] ?? null
  );
};

/**
 * Last week's suggestion cards (spec §1-3): a card per pattern under its range, in weekAdvice's
 * order, with the over-range lines as text; at most 3 items. `picked` holds the routine the user
 * chose with "change", by pattern.
 */
export const weekSuggestions = ({
  rows,
  push,
  pull,
  sets,
  exercises,
  routines,
  seedOrder,
  picked,
}: {
  rows: PatternRow[];
  push: number;
  pull: number;
  sets: ProgressSet[];
  exercises: Map<string, ProgressExercise>;
  routines: SuggestionRoutine[];
  seedOrder: ReadonlyMap<string, number>;
  picked: ReadonlyMap<string, number>;
}): WeekItem[] =>
  adviceItems(rows, push, pull, true).map((item): WeekItem => {
    if (item.status === "over") return { kind: "line", text: item.text };
    const row = rows.find(r => r.pattern === item.pattern)!;
    const t = targetOf(item.pattern)!;
    const gap = Math.ceil(t.min - row.thisWeek);
    const exercise = pickExercise(item.pattern, sets, exercises, seedOrder);
    const chosen = routines.find(r => r.id === picked.get(item.pattern));
    const routine = chosen ?? pickRoutine(item.pattern, routines, exercises);
    const inRoutine =
      !!exercise &&
      !!routine &&
      routine.rows.some(x => x.exerciseId === exercise.id && x.section !== "warmup" && !x.groupId);
    return {
      kind: "card",
      card: {
        pattern: item.pattern,
        sets: row.thisWeek,
        gap,
        avg: row.avg,
        underWeeks: row.weeks.filter(w => w < t.min).length,
        range: rangeText(t),
        n: Math.min(gap, MAX_SETS),
        exercise,
        routine: routine && { id: routine.id, title: routine.title },
        inRoutine,
      },
    };
  });

export const whyText = (c: Suggestion) =>
  c.avg > 0
    ? `Your usual is ${usual(c.avg)} a week (last 4 weeks) and the range is ${c.range}.`
    : `You had no ${label(c.pattern).toLowerCase()} sets in the 4 weeks before either. The range is ${c.range}.`;

export const streakText = (c: Suggestion) =>
  c.underWeeks >= 3 ? `Under the range ${c.underWeeks} of the last 4 weeks.` : null;

/** Only for a card with an exercise and a routine. */
export const actionText = (c: Suggestion) => {
  const ex = c.exercise?.name ?? "";
  const to = c.routine?.title ?? "";
  return c.inRoutine
    ? `Add ${c.n} ${c.n === 1 ? "set" : "sets"} to ${ex} in ${to}`
    : `Add ${c.n} × ${ex} to ${to}`;
};
