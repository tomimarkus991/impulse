import { addWeeks, startOfWeek } from "date-fns";
import { PATTERNS } from "../../db/types";
import type { ProgressExercise, ProgressSet } from "./types";
import type { TimerCredit } from "./timerCredits";

const PUSH = ["vertical_push", "horizontal_push"];
const PULL = ["vertical_pull", "horizontal_pull"];
const monday = (d: Date) => startOfWeek(d, { weekStartsOn: 1 });

/**
 * How much one set counts toward a pattern's weekly sets: an accessory set (a shin raise after the
 * pistols) half, so lighter extras don't fill a pattern like the main work does
 */
export const ACCESSORY_WEIGHT = 0.5;
export const setWeight = (section: string | null | undefined) =>
  section === "accessory" ? ACCESSORY_WEIGHT : 1;

/** `weeks`: the 4 full weeks before, oldest first, whose mean is `avg` */
export type PatternRow = { pattern: string; thisWeek: number; avg: number; weeks: number[] };

/**
 * The working sets per pattern in the week holding `now` (this week, or an earlier one paged back
 * to), the mean of the 4 full weeks before it (zero weeks count), and push / pull that week
 * (spec 2.4). Log results don't count; an accessory set counts half (setWeight). Weeks run Monday
 * to Sunday, local.
 */
export const weeklyVolume = (
  sets: ProgressSet[],
  exercises: Map<string, ProgressExercise>,
  now: Date,
  credits: TimerCredit[] = []
) => {
  const thisStart = monday(now).getTime();
  const nextStart = addWeeks(monday(now), 1).getTime();
  const fourBack = addWeeks(monday(now), -4).getTime();
  const starts = [-4, -3, -2, -1].map(n => addWeeks(monday(now), n).getTime());
  const counts = new Map<string, { thisWeek: number; before: number; weeks: number[] }>();
  const add = (pattern: string, t: number, weight: number) => {
    const c = counts.get(pattern) ?? { thisWeek: 0, before: 0, weeks: [0, 0, 0, 0] };
    if (t >= thisStart) c.thisWeek += weight;
    else {
      c.before += weight;
      c.weeks[starts.findLastIndex(s => t >= s)] += weight;
    }
    counts.set(pattern, c);
  };
  for (const s of sets) {
    if (s.source === "log") continue;
    const pattern = exercises.get(s.exerciseId)?.pattern;
    if (!pattern) continue;
    const t = Date.parse(s.startedAt);
    if (t < fourBack || t >= nextStart) continue;
    add(pattern, t, setWeight(s.section));
  }
  // Timer runs with no sets, counted by their routine's credit (workout/progress/timerCredits)
  for (const c of credits) {
    const t = Date.parse(c.startedAt);
    if (t < fourBack || t >= nextStart) continue;
    add(c.pattern, t, c.weight);
  }
  const rows: PatternRow[] = PATTERNS.flatMap(p => {
    const c = counts.get(p);
    return c ? [{ pattern: p, thisWeek: c.thisWeek, avg: c.before / 4, weeks: c.weeks }] : [];
  });
  const sum = (ps: string[]) => ps.reduce((n, p) => n + (counts.get(p)?.thisWeek ?? 0), 0);
  return { rows, push: sum(PUSH), pull: sum(PULL) };
};

/**
 * The week card's totals with planned sets counted as its rows count them (done + planned), so
 * the header and the push / pull bar add up to the rows: sets done, sets still planned, and push
 * and pull with their planned sets. `planned` is by pattern (plannedByPattern); a pattern planned
 * but not done yet gets its own row on the card, so its sets count too.
 */
export const weekTotals = (rows: PatternRow[], planned: ReadonlyMap<string, number>) => {
  const sum = (ps: string[]) =>
    ps.reduce(
      (n, p) => n + (rows.find(r => r.pattern === p)?.thisWeek ?? 0) + (planned.get(p) ?? 0),
      0
    );
  return {
    done: rows.reduce((n, r) => n + r.thisWeek, 0),
    planned: [...planned.values()].reduce((n, v) => n + v, 0),
    push: sum(PUSH),
    pull: sum(PULL),
  };
};

/**
 * One exercise's working sets per Monday week, oldest first, without log results (chart "Volume").
 * Weeks without sets between the first and the last count 0, so the chart doesn't skip them.
 */
export const exerciseWeeks = (sets: ProgressSet[]) => {
  const weeks = new Map<string, number>();
  for (const s of sets) {
    if (s.source === "log") continue;
    const key = monday(new Date(s.startedAt)).toISOString();
    weeks.set(key, (weeks.get(key) ?? 0) + 1);
  }
  if (!weeks.size) return [];
  const starts = [...weeks.keys()].sort();
  const out: { weekStart: string; count: number }[] = [];
  const last = Date.parse(starts.at(-1)!);
  // addWeeks keeps local Mondays across a daylight-saving change
  for (let d = new Date(starts[0]); d.getTime() <= last; d = addWeeks(d, 1)) {
    const weekStart = d.toISOString();
    out.push({ weekStart, count: weeks.get(weekStart) ?? 0 });
  }
  return out;
};
