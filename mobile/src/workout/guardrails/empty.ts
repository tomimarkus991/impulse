import { differenceInCalendarDays, format } from "date-fns";
import { readinessLevel } from "../readiness";
import { rpeInfo } from "../rpe";
import { trainingWorkouts, type TrainingWorkout } from "./history";
import type { GuardrailInput, Warning } from "./types";

export const RUN = 3;
export const low = (w: TrainingWorkout) =>
  (w.readiness != null && w.readiness <= 2) || (w.rpe != null && w.rpe >= 9);

/**
 * The last 3 training workouts each with readiness ≤ 2 or RPE ≥ 9 (spec 2.1). A workout with
 * neither recorded, or with values outside both, breaks the run.
 */
export const emptyWarnings = ({ sets }: GuardrailInput): Warning[] => {
  const ws = trainingWorkouts(sets);
  let n = 0;
  for (let i = ws.length - 1; i >= 0 && low(ws[i]); i--) n++;
  if (n < RUN) return [];
  const last3 = ws.slice(-3);
  const reason = last3.every(w => w.readiness != null && w.readiness <= 2)
    ? // The words the user tapped (workout/readiness): "Tired, Wrecked, Tired"
      `${last3.map(w => readinessLevel(w.readiness)?.label).join(", ")} over your last 3 workouts`
    : last3.every(w => w.rpe != null && w.rpe >= 9)
      ? // The effort words from the finish page: "Very hard, Max effort, Very hard"
        `${last3.map(w => rpeInfo(w.rpe!).word).join(", ")} over your last 3 workouts`
      : "Tired or very hard workouts in your last 3";
  return [
    {
      rule: "empty",
      key: `empty:${ws.at(-1)!.id}`,
      severity: "amber",
      subject: "Energy",
      title: "Running on empty",
      reason,
      level: n,
      fix: { kind: "lighter" },
      runs: last3.map(w => ({
        workoutId: w.id,
        startedAt: w.startedAt,
        readiness: w.readiness,
        rpe: w.rpe,
      })),
    },
  ];
};

/** A low workout's tag on the card: its readiness (with a battery) when that was low, else its RPE */
export const runTag = (w: { readiness: number | null; rpe: number | null }) => {
  const level = w.readiness != null && w.readiness <= 2 ? readinessLevel(w.readiness) : null;
  if (level) return { text: level.label, color: level.color, battery: level };
  const info = rpeInfo(w.rpe ?? 10);
  return { text: `${w.rpe ?? 10} ${info.word}`, color: info.color, battery: null };
};

/** "Today", "Yesterday", else "Mon": when a low workout was */
export const runDay = (startedAt: string, now: Date) => {
  const d = new Date(startedAt);
  const days = differenceInCalendarDays(now, d);
  return days === 0 ? "Today" : days === 1 ? "Yesterday" : format(d, "EEE");
};
