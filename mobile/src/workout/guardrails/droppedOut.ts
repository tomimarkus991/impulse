import { startOfDay, subDays } from "date-fns";
import type { Pattern } from "../../db/types";
import { PATTERN_LABEL } from "../labels";
import { daysBetween } from "./history";
import type { GuardrailInput, Warning } from "./types";

export const GONE_DAYS = 21;
export const WINDOW_DAYS = 56;
export const MIN_SESSIONS = 4;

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
 */
export const droppedOutWarnings = ({ sets, exercises, now }: GuardrailInput): Warning[] => {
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
  for (const s of train) {
    const at = Date.parse(s.startedAt);
    const pattern = exercises.get(s.exerciseId)?.pattern;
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
  const gone = (st: Stat) => !st.recent && st.window.size >= MIN_SESSIONS;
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
      fix: exerciseId ? { kind: "addBack", exerciseId } : null,
    };
  };
  const usable = (id: string) => {
    const e = exercises.get(id);
    return e != null && !e.archived;
  };
  const out: Warning[] = [];
  const goneP = new Set<string>();
  for (const [p, st] of byPattern) {
    if (!gone(st)) continue;
    goneP.add(p);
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
    if (!e || !usable(id) || !gone(st) || goneP.has(e.pattern)) continue;
    out.push(warning(`droppedOut:ex:${id}`, e.name, st, id));
  }
  return out;
};
