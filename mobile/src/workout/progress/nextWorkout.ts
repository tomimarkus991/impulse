import { addWeeks, format, startOfDay, startOfWeek } from "date-fns";
import { isWarmup } from "../../db/seed/library";
import { PATTERNS, type Pattern } from "../../db/types";
import { PATTERN_LABEL } from "../labels";
import type { PlannedSession } from "./plannedVolume";
import type { TimerCredit } from "./timerCredits";
import type { ProgressExercise, ProgressSet } from "./types";
import { targetOf, type PatternModes } from "./weeklyGuide";
import { familyOf, pickRoutine, type SuggestionRoutine } from "./weekSuggestions";
import { weeklyVolume } from "./weeklyVolume";
import { volumeCeiling } from "../guardrails/volume";
import { exerciseLevelDistance, type Level } from "../levelRank";

/** The groups a next workout can be built around. Wrist work is too small to fill a workout. */
const FAMILIES = ["pull", "push", "legs", "core", "mobility"] as const;
export type Family = (typeof FAMILIES)[number];

export const FAMILY_LABEL: Record<Family, string> = {
  pull: "Pull",
  push: "Push",
  legs: "Legs",
  core: "Core",
  mobility: "Mobility",
};

const DAY = 86_400_000;
/** The rolling window the sets are counted in */
const WINDOW_DAYS = 7;
/** A group trained this recently is still recovering, so it gets no suggestion */
const RECOVER_DAYS = 2;
/** Sets planned this soon count as done: the day that's coming will train them */
const PLANNED_DAYS = 2;
/**
 * One session's most working sets for a group and for one pattern, the routine's own included.
 * Past this, more sets add fatigue more than strength. A first guess, not from research: change freely.
 */
export const SESSION_GROUP_MAX = 10;
export const SESSION_PATTERN_MAX = 6;
const MAX_EXERCISES = 5;
const MAX_SETS = 4;

export type NextExercise = {
  id: string;
  name: string;
  pattern: string;
  sets: number;
  /** Its latest working set's workout start, ISO; null if never done */
  lastDone: string | null;
};

export type NextWorkout = {
  family: Family;
  /**
   * The group's patterns under their minimums, in the library's order. The counts below are theirs
   * only, so a pattern far over its range can't make the group read as done.
   */
  short: string[];
  /** Working sets of the short patterns in the last 7 days */
  done: number;
  /** The sum of the short patterns' range minimums */
  target: number;
  /** The short patterns' sets planned in the next 2 days, counted as done */
  planned: number;
  /** Whole days since the short patterns' latest set; null if never trained */
  daysSince: number | null;
  /** What to add to the routine's own rows; empty when the routine covers the gap */
  exercises: NextExercise[];
  routine: { id: number; title: string; color: string } | null;
};

const patternsOf = (family: Family) =>
  PATTERNS.filter(p => familyOf(p) === family && targetOf(p) != null);

/**
 * The suggested next workout (roadmap 28): the group furthest under its ranges over the last 7
 * days, with what's planned in the next 2 days counted as done. A group trained in the last 2 days
 * is left to recover. The routine it starts as counts too: only the gap it leaves is added, at most
 * 10 sets for the group and 6 per pattern in the session, and never so many that a pattern goes
 * past its range or sets off the volume warning (guardrails/volume). The exercises done most
 * recently come first, then the library's easiest. Among those never done, the ones nearer the
 * user's `level` come first (levelRank). `picked` is the routine the user chose. Null when no group
 * is short, or nothing can be added without junk volume.
 * `leaveOut` holds families it may not pick: this week's missed sessions (missedFamilies).
 */
export const nextWorkout = ({
  sets,
  exercises,
  routines,
  seedOrder,
  now,
  modes,
  credits = [],
  planned = [],
  picked,
  leaveOut,
  level,
}: {
  sets: ProgressSet[];
  exercises: Map<string, ProgressExercise>;
  routines: SuggestionRoutine[];
  seedOrder: ReadonlyMap<string, number>;
  now: Date;
  modes?: PatternModes;
  credits?: TimerCredit[];
  planned?: PlannedSession[];
  picked?: number | null;
  leaveOut?: ReadonlySet<Family>;
  /** The user's level: reorders exercises never done, never hides one */
  level?: Level | null;
}): NextWorkout | null => {
  const from = now.getTime() - WINDOW_DAYS * DAY;
  const counts = new Map<string, number>();
  const latest = new Map<string, string>();
  const lastDone = new Map<string, string>();
  const bump = (m: Map<string, number>, k: string, n: number) => m.set(k, (m.get(k) ?? 0) + n);
  for (const s of sets) {
    if (s.source === "log") continue;
    const e = exercises.get(s.exerciseId);
    if (!e) continue;
    if (s.startedAt > (latest.get(e.pattern) ?? "")) latest.set(e.pattern, s.startedAt);
    if (s.startedAt > (lastDone.get(e.id) ?? "")) lastDone.set(e.id, s.startedAt);
    const t = Date.parse(s.startedAt);
    if (t >= from && t <= now.getTime()) bump(counts, e.pattern, 1);
  }
  for (const c of credits) {
    const t = Date.parse(c.startedAt);
    if (c.startedAt > (latest.get(c.pattern) ?? "")) latest.set(c.pattern, c.startedAt);
    if (t >= from && t <= now.getTime()) bump(counts, c.pattern, c.weight);
  }
  // A workout in progress, and routine days from now to 2 days ahead that weren't skipped
  const soon = new Map<string, number>();
  const today = startOfDay(now).getTime();
  const until = now.getTime() + PLANNED_DAYS * DAY;
  for (const p of planned) {
    const t = Date.parse(p.start);
    const coming = p.kind === "active" || (!p.skipped && t >= today && t <= until);
    if (!coming) continue;
    for (const r of p.rows) {
      const pattern = exercises.get(r.exerciseId)?.pattern;
      if (pattern) bump(soon, pattern, r.sets);
    }
  }
  const week = new Map(weeklyVolume(sets, exercises, now, credits).rows.map(r => [r.pattern, r]));

  const groups = FAMILIES.map(family => {
    const patterns = patternsOf(family).map(p => {
      const t = targetOf(p, modes)!;
      const done = counts.get(p) ?? 0;
      const coming = soon.get(p) ?? 0;
      return { pattern: p, t, done, coming, gap: Math.max(0, Math.ceil(t.min - done - coming)) };
    });
    const last = patterns.reduce((a, p) => {
      const at = latest.get(p.pattern) ?? "";
      return at > a ? at : a;
    }, "");
    const target = patterns.reduce((n, p) => n + p.t.min, 0);
    const need = patterns.reduce((n, p) => n + p.gap, 0);
    return {
      family,
      patterns,
      target,
      need,
      done: patterns.reduce((n, p) => n + p.done, 0),
      planned: patterns.reduce((n, p) => n + p.coming, 0),
      daysSince: last ? Math.floor((now.getTime() - Date.parse(last)) / DAY) : null,
    };
  }).filter(
    g =>
      !leaveOut?.has(g.family) &&
      g.need > 0 &&
      g.target > 0 &&
      !(g.daysSince != null && g.daysSince < RECOVER_DAYS)
  );
  // On a tie (a fresh start: every group all short, none trained) the goal's focus goes first
  const focused = (family: Family) =>
    patternsOf(family).some(p => modes?.[p] === "focus") ? 1 : 0;
  const [group] = groups.sort(
    (a, b) =>
      b.need / b.target - a.need / a.target ||
      (b.daysSince ?? Infinity) - (a.daysSince ?? Infinity) ||
      focused(b.family) - focused(a.family) ||
      FAMILIES.indexOf(a.family) - FAMILIES.indexOf(b.family)
  );
  if (!group) return null;

  const byGap = [...group.patterns].sort((a, b) => b.gap - a.gap);
  const chosen =
    routines.find(r => r.id === picked) ??
    pickRoutine(byGap[0].pattern, routines, exercises, new Map());
  // The routine's own Main rows: their sets count, and their exercises aren't suggested again
  const own = new Map<string, number>();
  const inRoutine = new Set<string>();
  for (const r of chosen?.rows ?? []) {
    if (r.section === "warmup") continue;
    const pattern = exercises.get(r.exerciseId)?.pattern;
    if (pattern) bump(own, pattern, r.sets);
    inRoutine.add(r.exerciseId);
  }
  const ownGroup = group.patterns.reduce((n, p) => n + (own.get(p.pattern) ?? 0), 0);

  // What each pattern may take: its gap after the routine, under the session cap, the range's max
  // and the volume warning's line (both counted on the calendar week, as the week card and warning do)
  const room = new Map(
    byGap.map(p => {
      const mine = own.get(p.pattern) ?? 0;
      const row = week.get(p.pattern);
      const thisWeek = (row?.thisWeek ?? 0) + p.coming + mine;
      const ceiling = volumeCeiling(p.pattern, row?.avg ?? 0);
      return [
        p.pattern,
        Math.max(
          0,
          Math.min(
            p.gap - mine,
            SESSION_PATTERN_MAX - mine,
            p.t.max == null ? Infinity : p.t.max - thisWeek,
            ceiling == null ? Infinity : ceiling - thisWeek
          )
        ),
      ];
    })
  );
  // The session's group budget, one set at a time to the pattern furthest behind
  let budget = SESSION_GROUP_MAX - ownGroup;
  const alloc = new Map<string, number>();
  for (let more = true; budget > 0 && more;) {
    more = false;
    for (const p of byGap) {
      if (budget <= 0) break;
      if ((alloc.get(p.pattern) ?? 0) >= room.get(p.pattern)!) continue;
      bump(alloc, p.pattern, 1);
      budget--;
      more = true;
    }
  }

  // Each pattern's exercises: the latest done first, then nearest the level, then the library's
  // order, none the routine has. Done ones keep their place: the level only orders the new ones
  const rank = (e: ProgressExercise) => lastDone.get(e.id) ?? "";
  const pool = (pattern: string) =>
    [...exercises.values()]
      .filter(
        e =>
          !e.archived &&
          e.pattern === pattern &&
          !isWarmup(e.id) &&
          !inRoutine.has(e.id) &&
          (lastDone.has(e.id) || seedOrder.has(e.id))
      )
      .sort(
        (a, b) =>
          rank(b).localeCompare(rank(a)) ||
          exerciseLevelDistance(level, a) - exerciseLevelDistance(level, b) ||
          (seedOrder.get(a.id) ?? Infinity) - (seedOrder.get(b.id) ?? Infinity)
      );
  // As few exercises as the sets need (4 sets each at most), the sets spread evenly over them
  const list: NextExercise[] = [];
  for (const p of byGap) {
    const n = alloc.get(p.pattern) ?? 0;
    if (!n) continue;
    const picks = pool(p.pattern).slice(0, Math.ceil(n / MAX_SETS));
    const each = Math.floor(n / Math.max(1, picks.length));
    const extra = n % Math.max(1, picks.length);
    picks.forEach((e, i) =>
      list.push({
        id: e.id,
        name: e.name,
        pattern: e.pattern,
        // A short pool can't hold every set: the rest are left out, not piled on
        sets: Math.min(MAX_SETS, each + (i < extra ? 1 : 0)),
        lastDone: lastDone.get(e.id) ?? null,
      })
    );
  }
  const exercisesOut = list.slice(0, MAX_EXERCISES);
  // Nothing to add and nothing of the group in the routine: no workout to suggest
  if (!exercisesOut.length && !(chosen && ownGroup > 0)) return null;
  const short = group.patterns.filter(p => p.gap > 0);
  const shortLast = short.reduce((a, p) => {
    const at = latest.get(p.pattern) ?? "";
    return at > a ? at : a;
  }, "");
  return {
    family: group.family,
    short: short.map(p => p.pattern),
    done: short.reduce((n, p) => n + p.done, 0),
    target: short.reduce((n, p) => n + p.t.min, 0),
    planned: short.reduce((n, p) => n + p.coming, 0),
    daysSince: shortLast ? Math.floor((now.getTime() - Date.parse(shortLast)) / DAY) : null,
    exercises: exercisesOut,
    routine: chosen && { id: chosen.id, title: chosen.title, color: chosen.color },
  };
};

const setWord = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)}`;

/**
 * What's behind: the group's name when all of its patterns are short, else the short patterns
 * ("Horizontal push", "Vertical pull and straight arm").
 */
const shortName = (w: NextWorkout) => {
  if (!w.short.length || w.short.length === patternsOf(w.family).length)
    return FAMILY_LABEL[w.family];
  const names = w.short.map((p, i) => {
    const label = PATTERN_LABEL[p as Pattern] ?? p;
    return i ? label.toLowerCase() : label;
  });
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];
};

/** The card's and notification's title: "Horizontal push is behind", "Push is behind". */
export const nextTitle = (w: NextWorkout) => {
  const many = w.short.length > 1 && w.short.length < patternsOf(w.family).length;
  return `${shortName(w)} ${many ? "are" : "is"} behind`;
};

/**
 * The card's why line: the short patterns' sets against their minimums, and when they were last
 * trained. It names the same patterns as the title, so the count never reads over its minimum.
 */
export const nextWhy = (w: NextWorkout) => {
  const name = shortName(w).toLowerCase();
  const last =
    w.daysSince == null
      ? `No ${name} sets logged yet.`
      : w.daysSince === 0
        ? `Last ${name} sets were today.`
        : w.daysSince === 1
          ? `Last ${name} sets were yesterday.`
          : `Last ${name} sets were ${w.daysSince} days ago.`;
  const soon = w.planned > 0 ? `, ${setWord(w.planned)} more planned in the next 2 days` : "";
  return {
    count: `${setWord(w.done)} of ${w.target}`,
    rest: ` ${name} sets in the last 7 days${soon}. ${last}`,
  };
};

/**
 * A day the nudge may show: nothing planned on it that's still to come (a routine event, Rest
 * included, or a workout in progress), no other event on it (a typed "Run" is the day's plan too),
 * no working set logged on it yet, and not a trip or busy day. `events` holds yyyy-MM-dd days
 * (loadEventDays); `planned` stays routine-only, as its sets count toward the week elsewhere.
 */
export const isFreeDay = ({
  planned,
  sets,
  away,
  events,
  now,
}: {
  planned: PlannedSession[];
  sets: ProgressSet[];
  away: ReadonlySet<string>;
  events: ReadonlySet<string>;
  now: Date;
}) => {
  const day = format(now, "yyyy-MM-dd");
  const onDay = (iso: string) => format(new Date(iso), "yyyy-MM-dd") === day;
  if (away.has(day) || events.has(day)) return false;
  if (planned.some(p => p.kind === "active" || (!p.skipped && onDay(p.start)))) return false;
  return !sets.some(s => s.source !== "log" && onDay(s.startedAt));
};

/**
 * The calendar's empty week card: nothing finished yet (`sets` holds finished workouts only), no
 * workout in progress, and no session planned from today to the week's end, so "empty" is never wrong.
 */
export const isEmptyWeek = ({
  sets,
  planned,
  now,
}: {
  sets: ProgressSet[];
  planned: PlannedSession[];
  now: Date;
}) => {
  if (sets.length) return false;
  const from = startOfDay(now).getTime();
  const end = addWeeks(startOfWeek(now, { weekStartsOn: 1 }), 1).getTime();
  return !planned.some(p => {
    if (p.kind === "active") return true;
    const t = Date.parse(p.start);
    return !p.skipped && t >= from && t < end;
  });
};

/** The notification: "Pull is behind", with the count and how many exercises the card has. */
export const nudgeContent = (w: NextWorkout) => ({
  title: nextTitle(w),
  body: `${setWord(w.done)} of ${w.target} sets in the last 7 days. ${
    w.exercises.length
      ? `Tap for ${w.exercises.length === 1 ? "1 exercise" : `${w.exercises.length} exercises`} to add.`
      : `${w.routine?.title ?? "A routine"} covers it.`
  }`,
});

/** The card's and banner's line when the routine already covers the gap, else null. */
export const coveredText = (w: NextWorkout) =>
  !w.exercises.length && w.routine ? `${w.routine.title} covers it as it is` : null;
