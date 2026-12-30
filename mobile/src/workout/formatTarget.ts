import type { ExerciseKind, LoadStyle } from "../db/types";
import { formatLoads } from "./setLoads";
import { formatBands } from "./setBands";

export const formatRest = (sec: number) =>
  sec % 60 === 0
    ? `${sec / 60} min`
    : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

const pad = (n: number) => String(n).padStart(2, "0");

/** A max target of 999 reps or seconds means "as many as you can" and reads "max". */
export const MAX_TARGET = 999;

/** A hold: "45 s" under a minute, then "5 min" or "1:30". */
export const formatSeconds = (sec: number) => (sec < 60 ? `${sec} s` : formatRest(sec));

/** "This or more": "13s+" under a minute (the + reads with the number), then "1:30+". */
export const formatSecondsPlus = (sec: number) => (sec < 60 ? `${sec}s+` : `${formatRest(sec)}+`);

/**
 * A timed per-side row's seconds as each side does them: its stored total is both sides
 * together, so half, the left side taking the odd second as the warm-up timer splits it.
 */
export const eachSideSeconds = (total: number) => Math.ceil(total / 2);

/** "20–30 s" for short holds, "1:00–1:30" once the top end reaches a minute. */
export const timeRange = (min: number | null, max: number | null) => {
  if (max === MAX_TARGET) return min == null || min === max ? "max" : `${formatSeconds(min)}–max`;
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
 * "3 × 6–8 · +20 kg · Green band · rest 3 min", or "+10/12.5/15 kg" with a kg per set. Used on template items
 * and exercise cards.
 */
export const formatTarget = (
  kind: ExerciseKind,
  sets: number,
  min: number | null,
  max: number | null,
  restSec: number | null,
  load?: {
    kg: number | null;
    style: LoadStyle;
    perSet?: string | null;
    /** The planned bands (see setBands), shown by name when `bandNames` is given */
    bands?: string | null;
    bandNames?: Map<string, string>;
  },
  /**
   * A timed per-side row: its seconds are both sides' total (the timer splits them), shown as
   * each side's, as its set rows show them: 60 → "30 s each side"
   */
  eachSide = false
) => {
  if (eachSide && kind === "time")
    [min, max] = [min, max].map(v => (v == null || v === MAX_TARGET ? v : eachSideSeconds(v)));
  // A distance target is kept in metres
  if (kind === "distance") {
    [min, max] = [min, max].map(m => (m == null ? null : Math.round(m / 10) / 100));
  }
  const range =
    min == null && max == null
      ? null
      : kind === "time"
        ? timeRange(min, max)
        : kind === "reps" && max === MAX_TARGET
          ? min == null || min === max
            ? "max"
            : `${min}–max`
          : min != null && max != null && min !== max
            ? `${min}–${max}`
            : `${min ?? max}`;

  const unit = kind === "time" ? "" : UNIT[kind];
  // One run reads "5 km", not "1 × 5 km"
  const side = eachSide && range ? " each side" : "";
  const main = range
    ? kind === "distance" && sets === 1
      ? `${range}${unit}`
      : `${sets} × ${range}${unit}${side}`
    : sets === 1 && kind === "distance"
      ? "1 run"
      : `${sets} ${sets === 1 ? "set" : "sets"}`;
  const kgText = load ? formatLoads(load.kg, load.perSet ?? null) : null;
  const kg = kgText ? ` · ${load!.style === "bodyweight" ? "+" : ""}${kgText} kg` : "";
  const bandText = load?.bandNames ? formatBands(load.bands ?? null, load.bandNames) : null;
  const band = bandText ? ` · ${bandText}` : "";
  return restSec ? `${main}${kg}${band} · rest ${formatRest(restSec)}` : `${main}${kg}${band}`;
};
