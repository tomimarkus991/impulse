import type { SelectPreset, SelectTemplateItem, SelectWorkoutExercise } from "../db/types";
import type { SegmentDraft } from "./types";

/** workout_exercise rows copied from the template at start. */
export const planFromTemplate = (
  workoutId: string,
  template: SelectTemplateItem[],
  lastNotes: Map<string, string | null>,
  newId: () => string
): SelectWorkoutExercise[] =>
  template.map(t => ({
    id: newId(),
    workoutId,
    exerciseId: t.exerciseId,
    position: t.position,
    section: t.section,
    supersetGroup: t.supersetGroup,
    plannedSets: t.sets,
    targetMin: t.targetMin,
    targetMax: t.targetMax,
    restSec: t.restSec,
    targetLoadKg: t.loadKg,
    targetSetLoadsKg: t.setLoadsKg,
    targetBands: t.bands,
    timed: t.timed,
    rewarm: false,
    status: "planned",
    note: lastNotes.get(t.exerciseId) ?? t.note,
    plannedDrafts: null,
    bumpUndone: false,
    warmupPlan: null,
    guardrail: null,
  }));

/**
 * Events dated before this predate the preset link (migration 0010, 2 Dec 2026), so a null
 * presetId there can mean a preset's event. Later, a null presetId is a typed event. Events carry
 * no creation time, so the event's own date stands in for it (end of 2 Dec, Tallinn).
 */
export const PRESET_LINK_CUTOFF = Date.parse("2026-12-02T22:00:00.000Z");

/**
 * The event's preset: by id when stored. Only an event from before the preset link is matched by
 * title, among non-archived presets; a typed event never resolves to a preset by its name.
 */
export const resolveEventPreset = (
  event: { presetId: number | null; title: string; start: string },
  presets: SelectPreset[]
): SelectPreset | null => {
  if (event.presetId != null) return presets.find(p => p.id === event.presetId) ?? null;
  if (!(Date.parse(event.start) < PRESET_LINK_CUTOFF)) return null;
  return presets.find(p => !p.archived && p.title === event.title) ?? null;
};

export const emptySegment = (side: SegmentDraft["side"] = "both"): SegmentDraft => ({
  kind: "full",
  side,
  reps: null,
  seconds: null,
  loadKg: null,
  bands: [],
});

export const defaultSegments = (perSide: boolean): SegmentDraft[] =>
  perSide ? [emptySegment("left"), emptySegment("right")] : [emptySegment()];
