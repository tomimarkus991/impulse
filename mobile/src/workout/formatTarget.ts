import type { ExerciseKind, LoadStyle } from "../db/types";
import { formatLoads } from "./setLoads";

export const formatRest = (sec: number) =>
  sec % 60 === 0
    ? `${sec / 60} min`
    : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

const pad = (n: number) => String(n).padStart(2, "0");

/** A hold: "45 s" under a minute, then "5 min" or "1:30". */
export const formatSeconds = (sec: number) => (sec < 60 ? `${sec} s` : formatRest(sec));

/** "20–30 s" for short holds, "1:00–1:30" once the top end reaches a minute. */
const timeRange = (min: number | null, max: number | null) => {
  if (min != null && max != null && min !== max) {
    if (max < 60) return `${min}–${max} s`;
    const clock = (s: number) => `${Math.floor(s / 60)}:${pad(s % 60)}`;
    return `${clock(min)}–${clock(max)}`;
  }
  return formatSeconds((min ?? max)!);
};

const UNIT: Record<ExerciseKind, string> = {
  reps: "",
  time: " s",
  duration: " min",
  distance: " km",
};

/**
 * "3 × 6–8 · +20 kg · rest 3 min", or "+10/12.5/15 kg" with a kg per set. Used on template items
 * and exercise cards.
 */
export const formatTarget = (
  kind: ExerciseKind,
  sets: number,
  min: number | null,
  max: number | null,
  restSec: number | null,
  load?: { kg: number | null; style: LoadStyle; perSet?: string | null }
) => {
  // A distance target is kept in metres
  if (kind === "distance") {
    [min, max] = [min, max].map(m => (m == null ? null : Math.round(m / 10) / 100));
  }
  const range =
    min == null && max == null
      ? null
      : kind === "time"
        ? timeRange(min, max)
        : min != null && max != null && min !== max
          ? `${min}–${max}`
          : `${min ?? max}`;

  const unit = kind === "time" ? "" : UNIT[kind];
  // One run reads "5 km", not "1 × 5 km"
  const main = range
    ? kind === "distance" && sets === 1
      ? `${range}${unit}`
      : `${sets} × ${range}${unit}`
    : sets === 1 && kind === "distance"
      ? "1 run"
      : `${sets} sets`;
  const kgText = load ? formatLoads(load.kg, load.perSet ?? null) : null;
  const kg = kgText ? ` · ${load!.style === "bodyweight" ? "+" : ""}${kgText} kg` : "";
  return restSec ? `${main}${kg} · rest ${formatRest(restSec)}` : `${main}${kg}`;
};
