import { subDays } from "date-fns";
import type { Pattern } from "../../db/types";
import { PATTERN_LABEL } from "../labels";
import { daysBetween } from "./history";
import type { GuardrailInput, Warning } from "./types";

export const GONE_DAYS = 21;
export const WINDOW_DAYS = 56;
export const MIN_SESSIONS = 4;

type Stat = {
  /** Workout ids in the 8 weeks before the last 21 days */
  window: Set<string>;
  /** Has a working set in the last 21 days */
  recent: boolean;
  /** The last set's time, ms */
  last: number;
  /** Working sets per exercise in the window, to pick a pattern's most-trained exercise */
  perExercise: Map<string, number>;
};

/**
 * Exercises, and patterns, with sessions on at least 4 days in the 8 weeks before the last 21
 * days and none since (spec 2.1). Only when a training workout falls in the last 21 days:
 * otherwise it is a break and the ramp-up covers it.
 */
export const droppedOutWarnings = ({ sets, exercises, now }: GuardrailInput): Warning[] => {
  // subDays keeps local times across a daylight-saving change
  const goneFrom = subDays(now, GONE_DAYS).getTime();
  const windowFrom = subDays(now, GONE_DAYS + WINDOW_DAYS).getTime();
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
        st.perExercise.set(s.exerciseId, (st.perExercise.get(s.exerciseId) ?? 0) + 1);
      }
    }
  }
  const gone = (st: Stat) => !st.recent && st.window.size >= MIN_SESSIONS;
  const warning = (key: string, subject: string, st: Stat, exerciseId: string): Warning => {
    const days = daysBetween(new Date(st.last), now);
    return {
      rule: "droppedOut",
      key,
      severity: "blue",
      subject,
      title: `${subject} dropped out`,
      reason: `Last done ${days} days ago, ${st.window.size}× in the 8 weeks before`,
      level: days,
      fix: { kind: "addBack", exerciseId },
    };
  };
  const out: Warning[] = [];
  const goneP = new Set<string>();
  for (const [p, st] of byPattern) {
    if (!gone(st)) continue;
    goneP.add(p);
    const top = [...st.perExercise].sort((a, b) => b[1] - a[1])[0][0];
    out.push(warning(`droppedOut:pattern:${p}`, PATTERN_LABEL[p as Pattern] ?? p, st, top));
  }
  for (const [id, st] of byEx) {
    const e = exercises.get(id);
    if (!e || e.archived || !gone(st) || goneP.has(e.pattern)) continue;
    out.push(warning(`droppedOut:ex:${id}`, e.name, st, id));
  }
  return out;
};
