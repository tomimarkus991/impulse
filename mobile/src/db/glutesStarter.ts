import { and, eq, inArray } from "drizzle-orm";
import { db } from "../../app/_layout";
import { glutesStarter } from "../onboarding/glutesStarter";
import type { PlaceKind } from "../settings/profile";
import { showGlutesStarterNote } from "../settings/glutesStarterNote";
import { startSetup } from "../workout/addSetup";
import { exercisesTable, presetsTable, templateItemsTable } from "./schema";
import seed from "./seed/exercises.json";
import { insertTemplateItems, loadRoutineSetups, type TemplateItemInput } from "./templates";
import type { ExerciseKind } from "./types";
import { lastEntry } from "./workoutSession";

const LIBRARY_ID = new Map(seed.map(e => [e.name, e.id]));

const isFilled = (presetId: number) =>
  !!db
    .select({ id: templateItemsTable.id })
    .from(templateItemsTable)
    .where(eq(templateItemsTable.presetId, presetId))
    .get();

/**
 * Fills the starter Legs workout with beginner glute moves for `place`, after a first launch
 * whose goal picks include Glutes. Only a pinned Legs with nothing in it: never one the user has
 * already filled. Each move is the library's own exercise (not a user's of the same name), and
 * one the user archived is skipped. Rows start as an exercise added from the picker does, with
 * the starter's number of sets. Returns the preset's id, with its page's note turned on, or null
 * when nothing was added.
 */
export const addGlutesStarter = async (place: PlaceKind | null): Promise<number | null> => {
  const legs = db
    .select({ id: presetsTable.id })
    .from(presetsTable)
    .where(
      and(
        eq(presetsTable.title, "Legs"),
        eq(presetsTable.pinned, true),
        eq(presetsTable.archived, false)
      )
    )
    .get();
  if (!legs) return null;
  const presetId = legs.id;
  if (isFilled(presetId)) return null;

  const picks = glutesStarter(place);
  const ids = picks.flatMap(p => LIBRARY_ID.get(p.name) ?? []);
  const found = new Map(
    db
      .select({ id: exercisesTable.id, kind: exercisesTable.kind })
      .from(exercisesTable)
      .where(and(inArray(exercisesTable.id, ids), eq(exercisesTable.archived, false)))
      .all()
      .map(e => [e.id, e])
  );

  const next: Record<string, number> = {};
  const rows: TemplateItemInput[] = [];
  for (const { name, section, sets } of picks) {
    const exercise = found.get(LIBRARY_ID.get(name) ?? "");
    if (!exercise) continue;
    const setup = startSetup({
      kind: exercise.kind as ExerciseKind,
      presetId,
      section,
      routines: loadRoutineSetups(exercise.id),
      last: await lastEntry(exercise.id, presetId),
    });
    const position = next[section] ?? 0;
    next[section] = position + 1;
    rows.push({
      presetId,
      exerciseId: exercise.id,
      section,
      position,
      supersetGroup: null,
      note: null,
      timed: false,
      ...setup,
      sets,
    });
  }
  // Again after the awaits above, so a second call that ran alongside never adds twice
  if (isFilled(presetId) || !insertTemplateItems(rows).length) return null;
  showGlutesStarterNote(presetId);
  return presetId;
};
