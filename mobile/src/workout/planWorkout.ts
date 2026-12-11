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
    status: "planned",
    note: lastNotes.get(t.exerciseId) ?? t.note,
    plannedDrafts: null,
    bumpUndone: false,
    warmupPlan: null,
    guardrail: null,
  }));

/** The event's preset: by id when stored, otherwise by title among non-archived presets (old events). */
export const resolveEventPreset = (
  event: { presetId: number | null; title: string },
  presets: SelectPreset[]
): SelectPreset | null =>
  event.presetId != null
    ? (presets.find(p => p.id === event.presetId) ?? null)
    : (presets.find(p => !p.archived && p.title === event.title) ?? null);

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
