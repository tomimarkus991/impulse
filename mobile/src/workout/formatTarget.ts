import type { ExerciseKind } from "../db/types";

export const formatRest = (sec: number) =>
  sec % 60 === 0
    ? `${sec / 60} min`
    : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

const UNIT: Record<ExerciseKind, string> = { reps: "", time: " s", duration: " min" };

/** "3 × 6–8 · rest 3 min". Used on template items and exercise cards. */
export const formatTarget = (
  kind: ExerciseKind,
  sets: number,
  min: number | null,
  max: number | null,
  restSec: number | null
) => {
  const range =
    min == null && max == null
      ? null
      : min != null && max != null && min !== max
        ? `${min}–${max}`
        : `${min ?? max}`;

  const main = range ? `${sets} × ${range}${UNIT[kind]}` : `${sets} sets`;
  return restSec ? `${main} · rest ${formatRest(restSec)}` : main;
};
