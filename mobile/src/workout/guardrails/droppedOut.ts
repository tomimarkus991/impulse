import { addDays, startOfDay, subDays } from "date-fns";
import type { Pattern } from "../../db/types";
import { PATTERN_LABEL } from "../labels";
import { daysBetween, monday } from "./history";
import type { GuardrailInput, Warning } from "./types";

export const GONE_DAYS = 21;
export const WINDOW_DAYS = 56;
export const MIN_SESSIONS = 4;
/** This many exercises dropping out in one week is a program switch, not a lapse */
export const SWITCH_EXERCISES = 3;
/** Stretching and cardio come and go; a gap there is not worth a warning */
export const QUIET_PATTERNS: readonly string[] = ["mobility", "cardio"] satisfies Pattern[];

/** One exercise's training in the window, to pick a pattern's add-back */
type Trained = { sessions: Set<string>; sets: number; last: number };

type Stat = {
  /** Workout ids in the 8 weeks before the last 21 days */
  window: Set<string>;
  /** Has a working set in the last 21 days */
  recent: boolean;
  /** The last set's time, ms */
  last: number;
  /** Per exercise in the window */
  perExercise: Map<string, Trained>;
};

/**
 * Exercises, and patterns, with working sets in at least 4 sessions (workouts) in the 8 weeks
 * before the last 21 days and none since (spec 2.1). Only when a training workout falls in the
 * last 21 days: otherwise it is a break and the ramp-up covers it.
 *
 * Days are cut by calendar day, so the warning shows all of day 21 since the last session and
 * never on day 20, whatever the time of day.
 *
 * Mobility and cardio never warn. When 3 or more exercises reach their day 21 in one Monday week
 * (a program switch), none of them shows as an exercise; a dropped pattern still does. The week
 * is each drop's day 21 from its last set, counted for drops still ahead and for ones the user
 * came back from, so the warnings don't show on Monday and vanish on Wednesday, or come back
 * when one of the switch's exercises returns.
 */
export const droppedOutWarnings = ({
  sets,
  exercises,
  now,
  warmupLast = new Map(),
  inTemplates = new Set(),
}: GuardrailInput): Warning[] => {
  // Days 0–20 back are recent; days 21–76 back are the 56-day window
  const goneFrom = startOfDay(subDays(now, GONE_DAYS - 1)).getTime();
  const windowFrom = startOfDay(subDays(now, GONE_DAYS + WINDOW_DAYS - 1)).getTime();
  const train = sets.filter(s => s.source !== "log");
  if (!train.some(s => Date.parse(s.startedAt) >= goneFrom)) return [];

  const stat = (m: Map<string, Stat>, k: string) => {
    let st = m.get(k);
    if (!st) m.set(k, (st = { window: new Set(), recent: false, last: 0, perExercise: new Map() }));
    return st;
  };
  const byEx = new Map<string, Stat>();
  const byPattern = new Map<string, Stat>();
  /** Per exercise, its sets' workout ids and times, for the week it drops out in */
  const done = new Map<string, { workoutId: string; at: number }[]>();
  for (const s of train) {
    const at = Date.parse(s.startedAt);
    const pattern = exercises.get(s.exerciseId)?.pattern;
    if (pattern && QUIET_PATTERNS.includes(pattern)) continue;
    let list = done.get(s.exerciseId);
    if (!list) done.set(s.exerciseId, (list = []));
    list.push({ workoutId: s.workoutId, at });
    for (const st of [stat(byEx, s.exerciseId), ...(pattern ? [stat(byPattern, pattern)] : [])]) {
      st.last = Math.max(st.last, at);
      if (at >= goneFrom) st.recent = true;
      else if (at >= windowFrom) {
        st.window.add(s.workoutId);
        let t = st.perExercise.get(s.exerciseId);
        if (!t) st.perExercise.set(s.exerciseId, (t = { sessions: new Set(), sets: 0, last: 0 }));
        t.sessions.add(s.workoutId);
        t.sets++;
        t.last = Math.max(t.last, at);
      }
    }
  }
  // Moved to the warm-up and still done there: recent for the exercise and its pattern
  for (const [id, at] of warmupLast) {
    if (at < goneFrom) continue;
    const pattern = exercises.get(id)?.pattern;
    for (const st of [byEx.get(id), pattern ? byPattern.get(pattern) : undefined])
      if (st) st.recent = true;
  }
  /** Every training workout's time, oldest first */
  const sessions = [...new Set(train.map(s => Date.parse(s.startedAt)))].sort((a, b) => a - b);
  /**
   * Where its 21 days count from: the last set, or the first workout after it when its 21 days
   * ran out during a break (no training until after day 21). Coming back from a break isn't the
   * moment everything dropped out.
   */
  const from = (st: Stat) => {
    const next = sessions.find(t => t > st.last);
    return next != null && daysBetween(new Date(st.last), new Date(next)) >= GONE_DAYS
      ? next
      : st.last;
  };
  const gone = (st: Stat) =>
    !st.recent &&
    st.window.size >= MIN_SESSIONS &&
    daysBetween(new Date(from(st)), now) >= GONE_DAYS;
  const warning = (key: string, subject: string, st: Stat, exerciseId: string | null): Warning => {
    const days = daysBetween(new Date(st.last), now);
    return {
      rule: "droppedOut",
      key,
      severity: "blue",
      subject,
      title: `${subject} dropped out`,
      reason: `Last done ${days} days ago, ${st.window.size}× in the 8 weeks before`,
      level: days,
      // Still in a template: it is planned already, adding it would change nothing
      fix: exerciseId && !inTemplates.has(exerciseId) ? { kind: "addBack", exerciseId } : null,
    };
  };
  const usable = (id: string) => {
    const e = exercises.get(id);
    return e != null && !e.archived;
  };
  /**
   * The Mondays (ms) of the weeks the exercise dropped out in: for each set followed by none for
   * 21 days (the last set too), the week of that day 21, when the 8 weeks before it hold 4
   * sessions. All of that is fixed once the set is done, so a drop still ahead counts already,
   * and one the user came back from keeps counting.
   */
  const dropWeeks = (id: string) => {
    const list = (done.get(id) ?? []).sort((a, b) => a.at - b.at);
    return list.flatMap((x, i) => {
      const day21 = addDays(startOfDay(x.at), GONE_DAYS);
      const next = list[i + 1]?.at;
      if (next != null && next < day21.getTime()) return [];
      const from = subDays(day21, GONE_DAYS + WINDOW_DAYS - 1).getTime();
      const sessions = new Set(
        list.filter(y => y.at >= from && y.at <= x.at).map(y => y.workoutId)
      );
      return sessions.size >= MIN_SESSIONS ? [monday(day21).getTime()] : [];
    });
  };
  const perWeek = new Map<number, number>();
  for (const id of done.keys())
    for (const week of usable(id) ? dropWeeks(id) : [])
      perWeek.set(week, (perWeek.get(week) ?? 0) + 1);
  /** Its current drop is one of a program switch's */
  const switched = (id: string) => {
    const week = monday(addDays(startOfDay(byEx.get(id)!.last), GONE_DAYS)).getTime();
    return (perWeek.get(week) ?? 0) >= SWITCH_EXERCISES;
  };

  const out: Warning[] = [];
  const goneP = new Set<string>();
  for (const [p, st] of byPattern) {
    if (!gone(st)) continue;
    goneP.add(p);
    // Dropped in a program switch's week (vertical and horizontal pull leaving together)
    const week = monday(addDays(startOfDay(from(st)), GONE_DAYS)).getTime();
    if ((perWeek.get(week) ?? 0) >= SWITCH_EXERCISES) continue;
    // Most sessions, then most sets, then the most recent; never an archived exercise
    const top = [...st.perExercise]
      .filter(([id]) => usable(id))
      .sort(
        ([, a], [, b]) => b.sessions.size - a.sessions.size || b.sets - a.sets || b.last - a.last
      )[0];
    out.push(
      warning(`droppedOut:pattern:${p}`, PATTERN_LABEL[p as Pattern] ?? p, st, top?.[0] ?? null)
    );
  }
  for (const [id, st] of byEx) {
    const e = exercises.get(id);
    if (!e || !usable(id) || !gone(st) || goneP.has(e.pattern) || switched(id)) continue;
    out.push(warning(`droppedOut:ex:${id}`, e.name, st, id));
  }
  return out;
};
