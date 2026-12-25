import type { ExerciseSetting } from "../settings";
import { bestText, eventValue, when } from "./format";
import { records, type ProgressEvent } from "./records";
import type { BandInfo, ProgressSet } from "./types";

/**
 * A PR set in the workout that's on: today's logged work sets of one exercise judged against its
 * finished history by the same records() the Progress tab uses, so the workout cheers exactly
 * what Progress will show once it's finished. Null when today beats nothing (or it's a first).
 */
export const livePr = (
  history: ProgressSet[],
  today: ProgressSet[],
  bands: Map<string, BandInfo>,
  settings: ExerciseSetting[]
): ProgressEvent | null => {
  if (!today.length) return null;
  const { exerciseId, workoutId } = today[0];
  const own = history.filter(s => s.exerciseId === exerciseId && s.workoutId !== workoutId);
  if (!own.length) return null;
  const { events } = records(
    [...own, ...today],
    bands,
    null,
    settings.length ? new Map([[exerciseId, settings]]) : new Map()
  );
  return events.find(e => e.workoutId === workoutId && e.type === "pr") ?? null;
};

/** The toast's two lines: "New best · 8 reps" and "Wall HSPU · was 7 reps · 4 Dec" */
export const livePrText = (
  e: ProgressEvent,
  name: string,
  bandNames: Map<string, string>,
  settings: ExerciseSetting[],
  now: Date
) => ({
  title: `New best · ${eventValue(e, bandNames, settings)}`,
  detail: e.prev
    ? `${name} · was ${bestText(e.kind!, e.prev.best, bandNames, settings)} · ${when(e.prev.at, now)}`
    : name,
});
