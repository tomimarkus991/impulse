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
    ? `Readiness ${last3.map(w => w.readiness).join(", ")} over your last 3 workouts`
    : last3.every(w => w.rpe != null && w.rpe >= 9)
      ? `RPE ${last3.map(w => w.rpe).join(", ")} over your last 3 workouts`
      : "Low readiness or very hard RPE in your last 3 workouts";
  return [
    {
      rule: "empty",
      key: `empty:${ws.at(-1)!.id}`,
      severity: "amber",
      subject: "Readiness",
      title: "Running on empty",
      reason,
      level: n,
      fix: { kind: "lighter" },
    },
  ];
};
