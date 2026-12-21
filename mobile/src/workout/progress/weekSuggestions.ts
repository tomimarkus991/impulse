import { isWarmup } from "../../db/seed/library";
import type { Pattern } from "../../db/types";
import { suggestedPatterns } from "../exerciseSuggestions";
import type { Mode } from "./patternModes";
import type { ProgressExercise, ProgressSet } from "./types";
import { adviceItems, rangeText, targetOf, type PatternModes } from "./weeklyGuide";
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
  /** How many of the 4 weeks before were also under the mode range's minimum */
  underWeeks: number;
  /** The working sets of the 4 weeks before, oldest first, for the card's mini chart */
  weeks: number[];
  range: string;
  /** Sets to add: the gap, at most 4 */
  n: number;
  exercise: { id: string; name: string; lastDone: string | null } | null;
  routine: { id: number; title: string } | null;
  /** The exercise is already a plain row of the routine, so Add raises its sets */
  inRoutine: boolean;
  /** The pattern's mode, whose range the gap and range are measured against */
  mode: Mode;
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
 * chose with "change", by pattern. `modes` sets each pattern's range; without it, all are normal.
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
  modes,
}: {
  rows: PatternRow[];
  push: number;
  pull: number;
  sets: ProgressSet[];
  exercises: Map<string, ProgressExercise>;
  routines: SuggestionRoutine[];
  seedOrder: ReadonlyMap<string, number>;
  picked: ReadonlyMap<string, number>;
  modes?: PatternModes;
}): WeekItem[] =>
  adviceItems(rows, push, pull, true, undefined, modes).map((item): WeekItem => {
    if (item.status === "over") return { kind: "line", text: item.text };
    const row = rows.find(r => r.pattern === item.pattern)!;
    const t = targetOf(item.pattern, modes)!;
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
        weeks: row.weeks,
        range: rangeText(t),
        n: Math.min(gap, MAX_SETS),
        exercise,
        routine: routine && { id: routine.id, title: routine.title },
        inRoutine,
        mode: modes?.[item.pattern as Pattern] ?? "normal",
      },
    };
  });

/** A piece of the card's why text, with a tone the card turns into a colour. */
export type TextPart = { text: string; tone: "plain" | "short" | "range" | "strong" };

/**
 * The card's why line (spec §9.2): how far short it is and of which range. A focus or maintain
 * range was set for a goal, so it names the goals (`goalForWhy`'s text).
 */
export const whyParts = (c: Suggestion, goals: string): TextPart[] => [
  { text: `${c.gap} short`, tone: "short" },
  { text: " of its ", tone: "plain" },
  { text: c.range, tone: "range" },
  {
    text: c.mode === "normal" ? " range" : ` ${c.mode} range for ${goals}`,
    tone: "plain",
  },
];

/** The caption beside the mini chart: the usual of the 4 weeks before, and how often it was short. */
export const weeksCaption = (c: Suggestion): TextPart[] => {
  if (c.avg === 0) return [{ text: "None the 4 weeks before", tone: "plain" }];
  return [
    { text: "Usually ", tone: "plain" },
    { text: usual(c.avg), tone: "strong" },
    {
      text:
        c.underWeeks === 4
          ? ", under the range every week"
          : // "under it 0 of 4 weeks" reads oddly: say the weeks before were fine
            c.underWeeks === 0
            ? ", in the range the 4 weeks before"
            : `, under it ${c.underWeeks} of 4 weeks`,
      tone: "plain",
    },
  ];
};

/** Only for a card with an exercise and a routine. */
export const actionText = (c: Suggestion) => {
  const ex = c.exercise?.name ?? "";
  const to = c.routine?.title ?? "";
  return c.inRoutine
    ? `Add ${c.n} ${c.n === 1 ? "set" : "sets"} to ${ex} in ${to}`
    : `Add ${c.n} × ${ex} to ${to}`;
};
