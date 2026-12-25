import { format } from "date-fns";
import { isWarmup } from "../../db/seed/library";
import type { Pattern } from "../../db/types";
import { suggestedPatterns } from "../exerciseSuggestions";
import { PATTERN_LABEL } from "../labels";
import type { Mode } from "./patternModes";
import type { Skipped } from "./plannedVolume";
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

/** One short pattern of this week, counting its planned sets, and what to add for it (spec §2, §3). */
export type Suggestion = {
  /** Add sets to a pattern under its range, or remove them from one over it */
  kind: "add" | "remove";
  pattern: string;
  /** The week's working sets done so far */
  sets: number;
  /** The week's sets still planned: routine events from today on, a workout in progress */
  planned: number;
  /** The plan of the routine days skipped this week, which the gap still counts */
  skipped?: number;
  /**
   * With the planned sets done, rounded up: sets short of the range's minimum (add), or over its
   * maximum (remove)
   */
  gap: number;
  /** The mean of the 4 weeks before */
  avg: number;
  /** How many of the 4 weeks before were also off the mode's range on the same side */
  offWeeks: number;
  /** The working sets of the 4 weeks before, oldest first, for the card's mini chart */
  weeks: number[];
  range: string;
  /** Sets to add or remove: the gap, at most 4; a remove keeps at least 1 set on its row */
  n: number;
  exercise: { id: string; name: string; lastDone: string | null } | null;
  /** `day`: its first start still to come this week, ISO; null if it isn't on the calendar */
  routine: { id: number; title: string; color: string; day: string | null } | null;
  /** The exercise is already a plain row of the routine, so Add raises its sets; always for a remove */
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
export const familyOf = (pattern: string | undefined) =>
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

/**
 * A routine still on the calendar this week that already has sets of the pattern's family first, so
 * the Add counts this week; then the most sets of the family, a matching title, the latest trained.
 */
export const pickRoutine = (
  pattern: string,
  routines: SuggestionRoutine[],
  exercises: Map<string, ProgressExercise>,
  upcoming: ReadonlyMap<number, string>
) => {
  const family = familyOf(pattern);
  const score = (r: SuggestionRoutine) =>
    r.rows
      .filter(
        x => x.section !== "warmup" && familyOf(exercises.get(x.exerciseId)?.pattern) === family
      )
      .reduce((n, x) => n + x.sets, 0);
  // Still to come this week and already training the family: leg sets don't belong in climbing
  // just because it's next on the calendar
  const soon = (r: SuggestionRoutine) => upcoming.has(r.id) && score(r) > 0;
  const named = (r: SuggestionRoutine) =>
    suggestedPatterns(r.title)?.includes(pattern as Pattern) ? 1 : 0;
  return (
    [...routines].sort(
      (a, b) =>
        Number(soon(b)) - Number(soon(a)) ||
        score(b) - score(a) ||
        named(b) - named(a) ||
        (b.trainedAt ?? "").localeCompare(a.trainedAt ?? "") ||
        a.id - b.id
    )[0] ?? null
  );
};

const plainRow = (x: SuggestionRoutine["rows"][number]) => x.section !== "warmup" && !x.groupId;

/**
 * The routines a remove card can take sets from: those with a plain row of the pattern that has
 * more than 1 set, for the card's routine list.
 */
export const removableRoutines = (
  pattern: string,
  routines: SuggestionRoutine[],
  exercises: Map<string, ProgressExercise>
) =>
  routines.filter(r =>
    r.rows.some(x => plainRow(x) && x.sets > 1 && exercises.get(x.exerciseId)?.pattern === pattern)
  );

/**
 * The row to take sets off for a pattern over its range: the plain row of the pattern with the most
 * sets, in the picked routine, else in the routines still on the calendar this week (earliest first
 * on a tie). Taking sets off a routine that isn't coming this week wouldn't change the week.
 */
const pickRemoval = (
  pattern: string,
  routines: SuggestionRoutine[],
  exercises: Map<string, ProgressExercise>,
  upcoming: ReadonlyMap<number, string>,
  chosen: SuggestionRoutine | undefined,
  skippedRoutines: readonly number[]
) => {
  // A skipped day's routine too: its sets are what put the plan over
  const pool = chosen
    ? [chosen]
    : routines.filter(r => upcoming.has(r.id) || skippedRoutines.includes(r.id));
  let best: { routine: SuggestionRoutine; exerciseId: string; sets: number } | null = null;
  for (const routine of removableRoutines(pattern, pool, exercises)) {
    for (const x of routine.rows) {
      if (!plainRow(x) || x.sets <= 1 || exercises.get(x.exerciseId)?.pattern !== pattern) continue;
      // On a tie a routine still to come wins (editing it changes this week), then the earliest
      const day = (id: number) => upcoming.get(id) ?? "\uffff";
      const earlier = !!best && x.sets === best.sets && day(routine.id) < day(best.routine.id);
      if (!best || x.sets > best.sets || earlier)
        best = { routine, exerciseId: x.exerciseId, sets: x.sets };
    }
  }
  return best;
};

/**
 * This week's suggestion cards (spec §1-3): a card per pattern still under its range with its
 * `planned` sets done, and a remove card per pattern over it whose sets a routine still to come
 * this week can give back (else its line as text), in weekAdvice's order; at most 3 items.
 * `upcoming` holds the routines still on the calendar this week (upcomingRoutines). `picked` holds
 * the routine the user chose from the routine pill, by pattern. `modes` sets each pattern's range;
 * without it, all are normal.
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
  planned = new Map(),
  upcoming = new Map(),
  skipped = new Map(),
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
  planned?: ReadonlyMap<string, number>;
  upcoming?: ReadonlyMap<number, string>;
  skipped?: ReadonlyMap<string, Skipped>;
}): WeekItem[] => {
  // A skipped day still counts as the plan: one bad day shouldn't ask for more sets
  const plannedOf = (pattern: string) =>
    (planned.get(pattern) ?? 0) + (skipped.get(pattern)?.sets ?? 0);
  const withPlanned = rows.map(r => ({ ...r, thisWeek: r.thisWeek + plannedOf(r.pattern) }));
  const advice = adviceItems(withPlanned, push, pull, false, undefined, modes);
  const items = advice.map((item): WeekItem => {
    const row = rows.find(r => r.pattern === item.pattern)!;
    const t = targetOf(item.pattern, modes)!;
    const chosen = routines.find(r => r.id === picked.get(item.pattern));
    const mode = modes?.[item.pattern as Pattern] ?? "normal";
    const routineOf = (r: SuggestionRoutine) => ({
      id: r.id,
      title: r.title,
      color: r.color,
      day: upcoming.get(r.id) ?? null,
    });
    if (item.status === "over") {
      const removal = pickRemoval(
        item.pattern,
        routines,
        exercises,
        upcoming,
        chosen,
        skipped.get(item.pattern)?.routines ?? []
      );
      const ex = removal && exercises.get(removal.exerciseId);
      if (!removal || !ex || t.max == null) return { kind: "line", text: item.text };
      const over = Math.ceil(row.thisWeek + plannedOf(item.pattern) - t.max);
      return {
        kind: "card",
        card: {
          kind: "remove",
          pattern: item.pattern,
          sets: row.thisWeek,
          planned: planned.get(item.pattern) ?? 0,
          skipped: skipped.get(item.pattern)?.sets ?? 0,
          gap: over,
          avg: row.avg,
          offWeeks: row.weeks.filter(w => w > t.max!).length,
          weeks: row.weeks,
          range: rangeText(t),
          n: Math.min(over, removal.sets - 1, MAX_SETS),
          exercise: { id: ex.id, name: ex.name, lastDone: null },
          routine: routineOf(removal.routine),
          inRoutine: true,
          mode,
        },
      };
    }
    const gap = Math.ceil(t.min - row.thisWeek - plannedOf(item.pattern));
    const exercise = pickExercise(item.pattern, sets, exercises, seedOrder);
    const routine = chosen ?? pickRoutine(item.pattern, routines, exercises, upcoming);
    const inRoutine =
      !!exercise &&
      !!routine &&
      routine.rows.some(x => x.exerciseId === exercise.id && x.section !== "warmup" && !x.groupId);
    return {
      kind: "card",
      card: {
        kind: "add",
        pattern: item.pattern,
        sets: row.thisWeek,
        planned: planned.get(item.pattern) ?? 0,
        skipped: skipped.get(item.pattern)?.sets ?? 0,
        gap,
        avg: row.avg,
        offWeeks: row.weeks.filter(w => w < t.min).length,
        weeks: row.weeks,
        range: rangeText(t),
        n: Math.min(gap, MAX_SETS),
        exercise,
        routine: routine && routineOf(routine),
        inRoutine,
        mode,
      },
    };
  });
  // Short without the skipped day but in range with it: say what happened, not "add more"
  const lines: WeekItem[] = rows.flatMap(r => {
    const s = skipped.get(r.pattern);
    if (!s || advice.some(i => i.pattern === r.pattern)) return [];
    const t = targetOf(r.pattern, modes);
    const without = r.thisWeek + (planned.get(r.pattern) ?? 0);
    if (!t || without >= t.min) return [];
    const name = PATTERN_LABEL[r.pattern as Pattern] ?? r.pattern;
    const days = s.days.length > 1 ? `${s.days.join(" and ")} were` : `${s.days[0]} was`;
    return [{ kind: "line", text: `${name}: ${days} skipped, so ${setCount(without)} this week` }];
  });
  // The line explains an orange row nothing else does, so it goes before the cards
  return [...lines, ...items].slice(0, 3);
};

const setCount = (n: number) =>
  `${Number.isInteger(n) ? n : n.toFixed(1)} ${n === 1 ? "set" : "sets"}`;

/** A piece of the card's why text, with a tone the card turns into a colour. */
export type TextPart = { text: string; tone: "plain" | "short" | "over" | "range" | "strong" };

const counting = (c: Suggestion): TextPart[] => {
  const what = [
    ...(c.planned > 0 ? ["what's planned"] : []),
    ...(c.skipped ? ["the skipped day's plan"] : []),
  ];
  return what.length ? [{ text: `, counting ${what.join(" and ")}`, tone: "plain" }] : [];
};

/**
 * The card's why line (spec §9.2): how far short it is and of which range, and that the planned
 * sets are counted when there are some. A focus or maintain range was set for a goal, so it names
 * the goals (`goalForWhy`'s text).
 */
export const whyParts = (c: Suggestion, goals: string): TextPart[] => [
  c.kind === "remove"
    ? { text: `${c.gap} over`, tone: "over" }
    : { text: `${c.gap} short`, tone: "short" },
  { text: c.kind === "remove" ? " its " : " of its ", tone: "plain" },
  { text: c.range, tone: "range" },
  {
    text: c.mode === "normal" ? " range" : ` ${c.mode} range for ${goals}`,
    tone: "plain",
  },
  ...counting(c),
  ...(c.kind === "remove"
    ? [
        {
          text: ". Extra sets here take recovery from the rest of the week",
          tone: "plain" as const,
        },
      ]
    : []),
];

/**
 * The caption beside the mini chart: the usual of the 4 weeks before, and how often it was off the
 * range on the card's side (short for an add, over for a remove).
 */
export const weeksCaption = (c: Suggestion): TextPart[] => {
  if (c.avg === 0) return [{ text: "None the 4 weeks before", tone: "plain" }];
  const side = c.kind === "remove" ? "over" : "under";
  return [
    { text: "Usually ", tone: "plain" },
    { text: usual(c.avg), tone: "strong" },
    {
      text:
        c.offWeeks === 4
          ? `, ${side} the range every week`
          : // "under it 0 of 4 weeks" reads oddly: say the weeks before were fine
            c.offWeeks === 0
            ? ", in the range the 4 weeks before"
            : `, ${side} it ${c.offWeeks} of 4 weeks`,
      tone: "plain",
    },
  ];
};

/** The action without the routine, which the card's routine pill names. */
export const addText = (c: Suggestion) => {
  const ex = c.exercise?.name ?? "";
  if (c.kind === "remove") return `Remove ${c.n} ${c.n === 1 ? "set" : "sets"} of ${ex}`;
  return c.inRoutine ? `Add ${c.n} ${c.n === 1 ? "set" : "sets"} to ${ex}` : `Add ${c.n} × ${ex}`;
};

/** The routine pill: where the sets go, and the routine's day if it's still to come this week. */
export const routineText = (c: Suggestion) => {
  if (!c.routine) return "";
  const day = c.routine.day ? ` · ${format(new Date(c.routine.day), "EEE")}` : "";
  const word = c.kind === "remove" ? "from" : c.inRoutine ? "in" : "to";
  return `${word} ${c.routine.title}${day}`;
};

/** Only for a card with an exercise and a routine. */
export const actionText = (c: Suggestion) => {
  const ex = c.exercise?.name ?? "";
  const to = c.routine?.title ?? "";
  if (c.kind === "remove") return `Remove ${c.n} ${c.n === 1 ? "set" : "sets"} of ${ex} from ${to}`;
  return c.inRoutine
    ? `Add ${c.n} ${c.n === 1 ? "set" : "sets"} to ${ex} in ${to}`
    : `Add ${c.n} × ${ex} to ${to}`;
};
