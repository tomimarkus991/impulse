import { differenceInCalendarDays, format } from "date-fns";
import type { LoadStyle } from "../../db/types";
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

/** A best value: "+22.5 kg × 3", "14 reps", "Red + Green", "No band", "18 s". */
export const bestText = (
  kind: PrKind,
  best: Best,
  names: Map<string, string>,
  settings: ExerciseSetting[]
): string => {
  if (kind === "load" && best.load) {
    const per = best.load.reps != null ? ` × ${best.load.reps}` : best.load.seconds != null ? ` × ${best.load.seconds} s` : "";
    return `${kg(best.load.kg)}${per}`;
  }
  if (kind === "setting" && best.setting) {
    const { reps: r, seconds } = best.setting;
    const work = r != null ? ` × ${reps(r)}` : seconds != null ? ` ${seconds} s` : "";
    return `${capitalized(settingsText(settings, best.setting.values))}${work}`;
  }
  if (kind === "reps" && best.reps) return reps(best.reps.reps);
  if (kind === "hold" && best.hold) return `${best.hold.seconds} s`;
  if (kind === "band" && best.band) return "none" in best.band ? "No band" : bandLabel(best.band.bandIds, names);
  return "—";
};

/** The kind the list shows as "Best …": the first one the exercise has, in table order. */
export const headlineBest = (best: Best): PrKind | null =>
  PR_ORDER.find(k => best[k] != null) ?? null;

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
    s?.reps != null ? `${s.reps}` : s?.seconds != null ? `${s.seconds} s` : "";
  const count = countOf(top);
  // " × n" from the segment that holds the PR value; nothing when it has no count
  const times = (s: SegmentDraft | undefined) => (countOf(s) ? ` × ${countOf(s)}` : "");
  const sameBands = (s: SegmentDraft) => s.bands.map(b => b.equipmentId).join("|") === e.values.bandIds.join("|");
  if (e.type === "pr" && e.kind === "load" && e.values.kg != null)
    return `${kg(e.values.kg)}${times(full.find(s => s.loadKg === e.values.kg))}`;
  if (e.type === "pr" && e.kind === "setting") {
    const work = e.values.anyReps != null ? ` × ${reps(e.values.anyReps)}` : e.values.anySeconds != null ? ` ${e.values.anySeconds} s` : "";
    return `${capitalized(settingsText(settings, e.settings))}${work}`;
  }
  if (e.type === "pr" && e.kind === "band") return `${bandLabel(e.values.bandIds, names)}${times(full.find(sameBands))}`;
  if (e.type === "pr" && e.kind === "hold" && e.values.seconds != null) return `${e.values.seconds} s`;
  if (e.type === "pr" && e.kind === "reps" && e.values.reps != null) return reps(e.values.reps);
  const plain = top?.reps != null ? reps(top.reps) : count;
  // A first time with settings leads with them, like the best: "Notch 8 × 8 reps"
  if (e.type === "first" && hasAnyValue(e.settings, settings)) {
    const values = capitalized(settingsText(settings, e.settings));
    return top?.reps != null ? `${values} × ${plain}` : plain ? `${values} ${plain}` : values;
  }
  return plain;
};
