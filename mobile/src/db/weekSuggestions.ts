import { and, eq, inArray, max } from "drizzle-orm";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import { isRestPreset } from "../utils/presets";
import { startSetup } from "../workout/addSetup";
import type { SuggestionRoutine } from "../workout/progress/weekSuggestions";
import { nextPosition } from "../workout/templateLayout";
import { isWarmupName } from "../workout/warmupRoutine";
import { exercisesTable, presetsTable, templateItemsTable, workoutsTable } from "./schema";
import {
  insertTemplateItems,
  loadRoutineSetups,
  loadTemplate,
  removeTemplateItems,
} from "./templates";
import type { ExerciseKind } from "./types";
import { lastEntry } from "./workoutSession";

/** The routines a week suggestion can add to (spec 28 §3): not archived, not Rest, not a warm-up. */
export const loadSuggestionRoutines = async (): Promise<SuggestionRoutine[]> => {
  const presets = db
    .select()
    .from(presetsTable)
    .where(eq(presetsTable.archived, false))
    .all()
    .filter(p => !isRestPreset(p) && !isWarmupName(p.title));
  if (!presets.length) return [];
  const ids = presets.map(p => p.id);
  const rows = db
    .select({
      presetId: templateItemsTable.presetId,
      exerciseId: templateItemsTable.exerciseId,
      section: templateItemsTable.section,
      sets: templateItemsTable.sets,
      groupId: templateItemsTable.groupId,
    })
    .from(templateItemsTable)
    .where(inArray(templateItemsTable.presetId, ids))
    .all();
  // Same query as loadRoutineSetups' trained map, for every candidate
  const trained = new Map(
    db
      .select({ presetId: workoutsTable.presetId, at: max(workoutsTable.startedAt) })
      .from(workoutsTable)
      .where(and(eq(workoutsTable.status, "finished"), inArray(workoutsTable.presetId, ids)))
      .groupBy(workoutsTable.presetId)
      .all()
      .map(r => [r.presetId, r.at])
  );
  return presets.map(p => ({
    id: p.id,
    title: p.title,
    color: p.color,
    trainedAt: trained.get(p.id) ?? null,
    rows: rows.filter(r => r.presetId === p.id).map(({ presetId: _, ...r }) => r),
  }));
};

/** What Undo needs: the row Add made, or the row it raised with its old set count. */
export type SuggestedUndo =
  { kind: "added"; id: string } | { kind: "bumped"; id: string; sets: number };

/**
 * A week suggestion's Add (spec 28 §4): more sets on the exercise's plain row in the routine, else a
 * new row at the end of Main set up like the routine page's add, with `n` sets. Group rows are
 * synced copies (db/exerciseGroups) whose sets a group edit rewrites, so they're never raised.
 */
export const addSuggestedSets = async (
  presetId: number,
  exerciseId: string,
  n: number
): Promise<SuggestedUndo> => {
  const items = await loadTemplate(presetId);
  const plain = items.find(
    i => i.exerciseId === exerciseId && i.section !== "warmup" && !i.groupId
  );
  if (plain) {
    db.update(templateItemsTable)
      .set({ sets: plain.sets + n })
      .where(eq(templateItemsTable.id, plain.id))
      .run();
    markDataChanged();
    return { kind: "bumped", id: plain.id, sets: plain.sets };
  }
  const exercise = db
    .select({ kind: exercisesTable.kind })
    .from(exercisesTable)
    .where(eq(exercisesTable.id, exerciseId))
    .get();
  // A Warm-up row's setup (1 set, no target, no rest) would make a poor Main row
  const routines = loadRoutineSetups(exerciseId).filter(r => r.section !== "warmup");
  const last = await lastEntry(exerciseId, presetId);
  const setup = startSetup({
    kind: (exercise?.kind ?? "reps") as ExerciseKind,
    presetId,
    section: "main",
    routines,
    last,
  });
  const [id] = insertTemplateItems([
    {
      presetId,
      exerciseId,
      section: "main",
      position: nextPosition(items, "main"),
      supersetGroup: null,
      note: null,
      timed: false,
      ...setup,
      sets: n,
    },
  ]);
  return { kind: "added", id };
};

/**
 * A week suggestion's Remove: fewer sets on the exercise's plain row in the routine, keeping at
 * least 1. Null when there's no plain row or nothing to take off (the routine changed since).
 */
export const removeSuggestedSets = async (
  presetId: number,
  exerciseId: string,
  n: number
): Promise<SuggestedUndo | null> => {
  const items = await loadTemplate(presetId);
  const plain = items.find(
    i => i.exerciseId === exerciseId && i.section !== "warmup" && !i.groupId
  );
  if (!plain || plain.sets <= 1) return null;
  db.update(templateItemsTable)
    .set({ sets: Math.max(1, plain.sets - n) })
    .where(eq(templateItemsTable.id, plain.id))
    .run();
  markDataChanged();
  return { kind: "bumped", id: plain.id, sets: plain.sets };
};

export const undoSuggestedSets = (undo: SuggestedUndo) => {
  if (undo.kind === "added") return removeTemplateItems([undo.id]);
  db.update(templateItemsTable)
    .set({ sets: undo.sets })
    .where(eq(templateItemsTable.id, undo.id))
    .run();
  markDataChanged();
};
