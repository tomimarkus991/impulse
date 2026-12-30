import { addDays, startOfDay, startOfWeek } from "date-fns";
import { FAMILY_LABEL, type Family } from "./nextWorkout";
import type { PlannedSession } from "./plannedVolume";
import type { ProgressExercise } from "./types";
import { familyOf } from "./weekSuggestions";

const isFamily = (f: string | undefined): f is Family => !!f && f in FAMILY_LABEL;

/**
 * The families of this week's missed routine days, Monday to Sunday: a day gone by with no workout,
 * or one marked Didn't train, Sick or Injured up to today (one marked ahead hasn't been missed yet).
 * Days with a workout, or made up later in the week, never reach here (loadPlannedSessions). A
 * session's family is the one most of its working sets are in; a tie gives each. The next-workout
 * nudge leaves them out, so it doesn't ask to squeeze a missed session into the rest of the week,
 * which the missed-day note says not to do. From next Monday they count again.
 */
export const missedFamilies = (
  sessions: readonly PlannedSession[],
  exercises: Map<string, ProgressExercise>,
  now: Date
): Set<Family> => {
  const monday = startOfWeek(now, { weekStartsOn: 1 }).getTime();
  const today = startOfDay(now).getTime();
  const tomorrow = addDays(startOfDay(now), 1).getTime();
  const out = new Set<Family>();
  for (const s of sessions) {
    if (s.kind !== "event") continue;
    const t = Date.parse(s.start);
    if (t < monday || t >= (s.skipped ? tomorrow : today)) continue;
    const sets = new Map<Family, number>();
    for (const r of s.rows) {
      const family = familyOf(exercises.get(r.exerciseId)?.pattern);
      if (isFamily(family) && r.sets > 0) sets.set(family, (sets.get(family) ?? 0) + r.sets);
    }
    const most = Math.max(0, ...sets.values());
    for (const [family, n] of sets) if (n === most) out.add(family);
  }
  return out;
};
