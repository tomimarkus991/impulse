import type { SelectExercise } from "../db/types";
import type { ExerciseKind, LoadStyle } from "../db/types";
import { laddersFor } from "../workout/progressions";
import { setValues } from "../workout/progress/assist";
import { addDays } from "date-fns";
import { markedWeeks } from "../workout/guardrails/deload";
import { illIn } from "../workout/guardrails/history";
import { comebacks, STEADY_DAYS } from "../workout/guardrails/rampUp";
import type { PainRow } from "../workout/guardrails/types";
import type { Outcome } from "../workout/progress/chart";
import type { BandInfo, ProgressExercise, ProgressSet, SetValues } from "../workout/progress/types";
import type { Badge, BadgeState, EarnedBy, FinishedWorkout, PlannedDay } from "./types";
import { goalLabel, goalMet, goalTarget, goalValue } from "./goals";
import { firstShiny } from "./shiny";
import { balancedWeeks, dayKey, noGapWeeks, type JudgedWeek } from "./weeks";

export type EvaluateInput = {
  badges: Badge[];
  /** Progress's working sets, any source, oldest first */
  sets: ProgressSet[];
  bands: Map<string, BandInfo>;
  exercises: SelectExercise[];
  /** Every finished workout, any source */
  workouts: FinishedWorkout[];
  planned: PlannedDay[];
  /** Sick and injured outcomes */
  illness: Outcome[];
  /** yyyy-MM-dd trip and busy days, where a planned day without a workout isn't missed */
  away?: ReadonlySet<string>;
  /** loadGuardrailPain(): pain scores, for Came back steady */
  pain?: PainRow[];
  now: Date;
};

const locked = (badge: Badge, progress: number, label: string): BadgeState => ({
  badge,
  unlockedAt: null,
  earnedBy: null,
  progress: Math.max(0, Math.min(progress, 0.99)),
  label,
  shinyAt: null,
  shinyBy: null,
});
const unlocked = (badge: Badge, unlockedAt: string, earnedBy: EarnedBy | null): BadgeState => ({
  badge,
  unlockedAt,
  earnedBy,
  progress: 1,
  label: "",
  shinyAt: null,
  shinyBy: null,
});

/** An unlock from its hits (sets reaching the number, oldest first), with its Shiny if any. */
const unlockedByHits = (badge: Badge, hits: ProgressSet[], workoutDates: string[]): BadgeState => {
  const [first] = hits;
  const state = unlocked(badge, first.startedAt, {
    workoutId: first.workoutId,
    setId: first.setId,
  });
  const shiny = firstShiny(hits, workoutDates);
  return shiny
    ? {
        ...state,
        shinyAt: shiny.startedAt,
        shinyBy: { workoutId: shiny.workoutId, setId: shiny.setId },
      }
    : state;
};

const METRIC = {
  load: (v: SetValues) => v.kg,
  reps: (v: SetValues) => v.reps,
  hold: (v: SetValues) => v.seconds,
};
const UNIT = {
  load: (n: number) => `+${n}`,
  reps: (n: number) => `${n}`,
  hold: (n: number) => `${n}`,
};
const SUFFIX = { load: " kg", reps: "", hold: " s" };

/** A run of ok weeks reaching `target`: unlock when its last week ends. */
const weekRun = (
  badge: Badge,
  weeks: JudgedWeek[],
  target: number,
  workouts: FinishedWorkout[]
) => {
  let run = 0;
  for (const w of weeks) {
    run = w.ok ? run + 1 : 0;
    if (run === target) {
      const inWeek = workouts.filter(x => {
        const t = Date.parse(x.startedAt);
        return t >= w.weekStart.getTime() && t < w.weekEnd.getTime();
      });
      const last = inWeek.at(-1);
      // The Sunday the week ends (spec 3.3), its last millisecond
      return unlocked(
        badge,
        new Date(w.weekEnd.getTime() - 1).toISOString(),
        last ? { workoutId: last.id } : null
      );
    }
  }
  return locked(badge, run / target, `${run} / ${target} wk`);
};

/** Spec 4: one state per badge, in the badges' order. Pure. */
export const evaluate = (input: EvaluateInput): BadgeState[] => {
  const {
    badges,
    sets,
    bands,
    exercises,
    workouts,
    planned,
    illness,
    away,
    pain = [],
    now,
  } = input;
  const byExercise = new Map<string, ProgressSet[]>();
  for (const s of sets) {
    const list = byExercise.get(s.exerciseId);
    if (list) list.push(s);
    else byExercise.set(s.exerciseId, [s]);
  }
  const values = new Map<string, { s: ProgressSet; v: SetValues }[]>();
  const valuesOf = (exerciseId: string) => {
    if (!values.has(exerciseId))
      values.set(
        exerciseId,
        (byExercise.get(exerciseId) ?? []).map(s => ({ s, v: setValues(s.segments, bands) }))
      );
    return values.get(exerciseId)!;
  };
  const counted = workouts
    .filter(w => w.source === "app" || w.source === "notion")
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  const appWorkouts = counted.filter(w => w.source === "app");
  const countedDates = counted.map(w => w.startedAt);
  const progressExercises = new Map<string, ProgressExercise>(
    exercises.map(e => [
      e.id,
      {
        id: e.id,
        name: e.name,
        pattern: e.pattern,
        kind: e.kind as ExerciseKind,
        perSide: e.perSide,
        loadStyle: e.loadStyle as LoadStyle,
      },
    ])
  );
  let noGap: JudgedWeek[] | null = null;
  let balanced: JudgedWeek[] | null = null;

  return badges.map(badge => {
    const src = badge.source;
    switch (src.type) {
      case "skill": {
        // The catalogue's ladder (spec 2.1), so it matches even after a goal is archived
        const place = badge.ladder;
        const goal = place ? exercises.find(e => e.id === place.goalId) : undefined;
        const ladder = goal
          ? laddersFor(goal, exercises).find(l => l.goal.id === goal.id)
          : undefined;
        // A harder step on the same ladder unlocks this one too, as a heavier set does on a track
        const harder = ladder && place ? ladder.steps.slice(place.step) : [];
        const hits = [src.exerciseId, ...harder.map(e => e.id)]
          .flatMap(id => byExercise.get(id) ?? [])
          .sort((a, b) => a.startedAt.localeCompare(b.startedAt));
        if (hits.length) return unlockedByHits(badge, hits, countedDates);
        const steps = ladder && place ? ladder.steps.slice(0, place.step - 1) : [];
        let best = -1;
        steps.forEach((e, i) => {
          if (byExercise.has(e.id)) best = i;
        });
        return locked(
          badge,
          (best + 1) / (steps.length + 1),
          best >= 0 ? steps[best].name : "Not started"
        );
      }
      case "track": {
        const read = METRIC[src.metric];
        const hits = valuesOf(src.exerciseId).filter(x => (read(x.v) ?? -Infinity) >= src.value);
        if (hits.length)
          return unlockedByHits(
            badge,
            hits.map(x => x.s),
            countedDates
          );
        const best = Math.max(0, ...valuesOf(src.exerciseId).map(x => read(x.v) ?? 0));
        const fmt = UNIT[src.metric];
        return locked(
          badge,
          best / src.value,
          `${fmt(best)} / ${fmt(src.value)}${SUFFIX[src.metric]}`
        );
      }
      case "workouts": {
        const nth = counted[src.value - 1];
        if (nth) return unlocked(badge, nth.startedAt, { workoutId: nth.id });
        return locked(badge, counted.length / src.value, `${counted.length} / ${src.value}`);
      }
      case "no_gap":
        noGap ??= noGapWeeks(
          planned,
          illness,
          now,
          new Set(counted.map(w => dayKey(new Date(w.startedAt)))),
          away
        );
        return weekRun(badge, noGap, src.value, counted);
      case "balanced":
        balanced ??= balancedWeeks(sets, progressExercises, now);
        return weekRun(badge, balanced, 4, counted);
      case "rpe": {
        let run = 0;
        for (const w of appWorkouts) {
          run = w.rpe != null ? run + 1 : 0;
          if (run === src.value) return unlocked(badge, w.startedAt, { workoutId: w.id });
        }
        return locked(badge, run / src.value, `${run} / ${src.value}`);
      }
      case "deload": {
        // A lighter week as the guardrails define it, with sets and no sick or injured day
        const week = markedWeeks({ sets, now }).find(w => {
          const end = addDays(w.weekStart, 7).getTime();
          return w.lighter && w.count > 0 && !illIn(illness, w.weekStart.getTime(), end - 1);
        });
        if (!week) return locked(badge, 0, "Not yet");
        const end = addDays(week.weekStart, 7).getTime();
        // Its last training set's workout
        const by = sets
          .filter(s => {
            const t = Date.parse(s.startedAt);
            return s.source !== "log" && t >= week.weekStart.getTime() && t < end;
          })
          .at(-1)?.workoutId;
        return unlocked(badge, new Date(end - 1).toISOString(), by ? { workoutId: by } : null);
      }
      case "steady": {
        // An eased-in comeback with nothing wrong in the 14 days after, once they have passed
        const c = comebacks({
          sets,
          exercises: progressExercises,
          outcomes: illness,
          pain,
          now,
        }).find(
          c =>
            !c.full &&
            c.wrong == null &&
            addDays(new Date(c.startedAt), STEADY_DAYS).getTime() <= now.getTime()
        );
        if (!c) return locked(badge, 0, "Not yet");
        return unlocked(badge, addDays(new Date(c.startedAt), STEADY_DAYS).toISOString(), {
          workoutId: c.workoutId,
        });
      }
      case "goal": {
        // Spec 3.5: only sets confirmed after the goal was made count. Logged
        // results have no real time (saved at noon), so they count by day.
        const made = Date.parse(src.createdAt);
        const madeDay = dayKey(new Date(made));
        let best: number | null = null;
        for (const s of byExercise.get(src.exerciseId) ?? []) {
          const at = s.completedAt ?? s.startedAt;
          const later =
            s.source === "log" ? dayKey(new Date(at)) >= madeDay : Date.parse(at) > made;
          if (!later) continue;
          const v = goalValue(src, s.segments, bands);
          if (goalMet(src, v))
            return unlocked(badge, at, { workoutId: s.workoutId, setId: s.setId });
          if (v != null && (best == null || v > best)) best = v;
        }
        return locked(badge, (best ?? 0) / goalTarget(src), goalLabel(src, best));
      }
    }
  });
};
