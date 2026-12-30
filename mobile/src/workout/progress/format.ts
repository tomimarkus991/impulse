import { differenceInCalendarDays, format } from "date-fns";
import type { LoadStyle } from "../../db/types";
import { formatSeconds } from "../formatTarget";
import { capitalized, hasAnyValue, settingsText, type ExerciseSetting } from "../settings";
import type { SegmentDraft } from "../types";
import { PR_ORDER, type Best, type PrKind, type ProgressEvent } from "./records";

const kg = (n: number) => `+${n} kg`;
const reps = (n: number) => `${n} ${n === 1 ? "rep" : "reps"}`;
const bandLabel = (ids: string[], names: Map<string, string>) =>
  ids.map(id => names.get(id) ?? "Band").join(" + ");

/**
 * An estimated 1RM in whole kg: signed added kg for a bodyweight exercise ("+36 kg", "−10 kg" for
 * band help), the total for a weighted one ("100 kg").
 */
export const oneRmText = (v: number, loadStyle: LoadStyle): string => {
  const r = Math.round(v) + 0;
  if (loadStyle === "external") return `${r} kg`;
  return `${r > 0 ? "+" : r < 0 ? "−" : ""}${Math.abs(r)} kg`;
};

/** A best value: "+22.5 kg × 3", "14 reps", "Red + Green", "No band", "18 s", "12 min". */
export const bestText = (
  kind: PrKind,
  best: Best,
  names: Map<string, string>,
  settings: ExerciseSetting[]
): string => {
  if (kind === "load" && best.load) {
    const per = best.load.reps != null ? ` × ${best.load.reps}` : best.load.seconds != null ? ` × ${formatSeconds(best.load.seconds)}` : "";
    return `${kg(best.load.kg)}${per}`;
  }
  if (kind === "setting" && best.setting) {
    const { reps: r, seconds } = best.setting;
    const work = r != null ? ` × ${reps(r)}` : seconds != null ? ` ${formatSeconds(seconds)}` : "";
    return `${capitalized(settingsText(settings, best.setting.values))}${work}`;
  }
  if (kind === "reps" && best.reps) return reps(best.reps.reps);
  if (kind === "hold" && best.hold) return formatSeconds(best.hold.seconds);
  if (kind === "band" && best.band) return "none" in best.band ? "No band" : bandLabel(best.band.bandIds, names);
  return "—";
};

/** The kind the list shows as "Best …": the first one the exercise has, in table order. */
export const headlineBest = (best: Best): PrKind | null =>
  PR_ORDER.find(k => best[k] != null) ?? null;

/** When a best was set; for No band, the day it began */
export const bestAt = (kind: PrKind, b: Best) => {
  if (kind === "load") return b.load?.at;
  if (kind === "setting") return b.setting?.at;
  if (kind === "reps") return b.reps?.at;
  if (kind === "hold") return b.hold?.at;
  return b.band && ("none" in b.band ? b.band.since : b.band.at);
};

export const PR_LABEL: Record<PrKind, string> = {
  load: "Heaviest load", setting: "Hardest set", reps: "Most reps", band: "Lightest band", hold: "Longest hold",
};

/** "2 days ago" within a week, else "12 Nov" (with the year when it isn't this year). */
export const when = (iso: string, now: Date) => {
  const d = new Date(iso);
  const days = differenceInCalendarDays(now, d);
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return format(d, d.getFullYear() === now.getFullYear() ? "d MMM" : "d MMM yyyy");
};

/**
 * The Lifts list row's second line: the headline best with its own date, then the last trained
 * day: "Best +30 kg × 5, 20 Aug 2025 · trained today". One day when they're the same: "Best 14
 * reps · today". No band dates from when it began: "Best No band since 27 Oct · trained today".
 */
export const bestLine = (
  b: Best,
  names: Map<string, string>,
  settings: ExerciseSetting[],
  now: Date
) => {
  const last = when(b.lastTrained, now);
  const kind = headlineBest(b);
  const at = kind && bestAt(kind, b);
  if (!kind || !at) return last;
  const value = `Best ${bestText(kind, b, names, settings)}`;
  const set = when(at, now);
  if (set === last) return `${value} · ${last}`;
  const noBand = kind === "band" && !!b.band && "none" in b.band;
  return `${value}${noBand ? " since " : ", "}${set} · trained ${last}`;
};

/**
 * The Goals card's best line label. A plan's best is the Plan sheet's "Best ever", picked by
 * estimated max (planFromHistory bestSetEver), so it can differ from the heaviest load the
 * exercise's page shows: it says so.
 */
export const goalBestLabel = (kind: "goal" | "plan") =>
  kind === "plan" ? "best by est. max" : "best ever";

/** The feed row's second line: "Heaviest load · 2 days ago". */
export const eventDetail = (e: Pick<ProgressEvent, "type" | "kind" | "startedAt">, now: Date) => {
  const what =
    e.type === "first" ? "First time logged" : e.type === "no_band" ? "First time without a band" : PR_LABEL[e.kind!];
  return `${what} · ${when(e.startedAt, now)}`;
};

/** The feed row's value: the PR's own number, or the set's reps / seconds for a first. */
export const eventValue = (
  e: ProgressEvent,
  names: Map<string, string>,
  settings: ExerciseSetting[]
): string => {
  const full = e.segments.filter(s => s.kind === "full");
  const top = full[0];
  const countOf = (s: SegmentDraft | undefined) =>
    s?.reps != null ? `${s.reps}` : s?.seconds != null ? formatSeconds(s.seconds) : "";
  const count = countOf(top);
  // " × n" from the segment that holds the PR value; nothing when it has no count
  const times = (s: SegmentDraft | undefined) => (countOf(s) ? ` × ${countOf(s)}` : "");
  const sameBands = (s: SegmentDraft) => s.bands.map(b => b.equipmentId).join("|") === e.values.bandIds.join("|");
  if (e.type === "pr" && e.kind === "load" && e.values.kg != null)
    return `${kg(e.values.kg)}${times(full.find(s => s.loadKg === e.values.kg))}`;
  if (e.type === "pr" && e.kind === "setting") {
    const work = e.values.anyReps != null ? ` × ${reps(e.values.anyReps)}` : e.values.anySeconds != null ? ` ${formatSeconds(e.values.anySeconds)}` : "";
    return `${capitalized(settingsText(settings, e.settings))}${work}`;
  }
  if (e.type === "pr" && e.kind === "band") return `${bandLabel(e.values.bandIds, names)}${times(full.find(sameBands))}`;
  if (e.type === "pr" && e.kind === "hold" && e.values.seconds != null) return formatSeconds(e.values.seconds);
  if (e.type === "pr" && e.kind === "reps" && e.values.reps != null) return reps(e.values.reps);
  const plain = top?.reps != null ? reps(top.reps) : count;
  // A first time with settings leads with them, like the best: "Notch 8 × 8 reps"
  if (e.type === "first" && hasAnyValue(e.settings, settings)) {
    const values = capitalized(settingsText(settings, e.settings));
    return top?.reps != null ? `${values} × ${plain}` : plain ? `${values} ${plain}` : values;
  }
  return plain;
};
