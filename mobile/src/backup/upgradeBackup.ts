import type { SelectExercise, SelectPreset, SelectTemplateItem } from "../db/types";
import seed from "../db/seed/exercises.json";
import {
  WARMUP_COLOR,
  WARMUP_ROUTINE,
  WARMUP_TITLE,
  isWarmupName,
  warmupTemplateRows,
} from "../workout/warmupRoutine";
import type { Backup } from "./backup";

type LibraryExercise = Pick<
  (typeof seed)[number],
  "id" | "batch" | "name" | "kind" | "perSide" | "loadStyle" | "pattern" | "areas"
>;

/**
 * Exercises a migration merged into another after it ran on this phone: the restore has to redo
 * it, since a backup made before the migration still has the old exercise.
 */
const MERGED: { from: string; to: string }[] = [
  // 0026_merge_handstand_pushups.sql: Handstand Push-Ups → Freestanding HSPU
  { from: "f133b91c-1429-5981-b22b-8fa9295ac1b4", to: "3fc68072-c2bc-4c5c-9e94-df459df9ea79" },
];

const exerciseRow = (e: LibraryExercise): SelectExercise => ({
  id: e.id,
  name: e.name,
  kind: e.kind,
  perSide: e.perSide,
  loadStyle: e.loadStyle,
  pattern: e.pattern,
  areas: JSON.stringify(e.areas),
  archived: false,
  image: null,
  video: null,
  muscles: null,
  gluteParts: null,
  equipment: null,
  level: null,
  instructions: null,
  progressions: null,
  loadStepKg: null,
  timeStepSec: null,
  warmups: true,
  warmupExerciseId: null,
  settings: null,
});

/**
 * Brings a backup made by an older app version up to what this version's updates did to the
 * phone, so restoring it doesn't undo them:
 * - library exercises added after the backup was made come back (ones the user deleted don't:
 *   only batches newer than any library exercise in the backup are added);
 * - exercises merged since then are merged again;
 * - the Warm-up routine is added when the backup predates it and has no warm-up routine.
 */
export const upgradeBackup = (
  backup: Backup,
  newId: () => string,
  library: LibraryExercise[] = seed
): Backup => {
  // A v1 file has no workout data; the restore seeds the whole library for it
  if (backup.sourceVersion === 1) return backup;

  const present = new Set(backup.exercises.map(e => e.id));
  const backupBatch = Math.max(0, ...library.filter(e => present.has(e.id)).map(e => e.batch));
  // No library exercise in the backup says nothing about its age, so nothing is added then
  const added =
    backupBatch > 0
      ? library.filter(e => e.batch > backupBatch && !present.has(e.id)).map(exerciseRow)
      : [];

  const mergedTo = new Map(MERGED.map(m => [m.from, m.to]));
  const merge = <T extends { exerciseId: string }>(row: T): T => {
    const to = mergedTo.get(row.exerciseId);
    return to ? { ...row, exerciseId: to } : row;
  };

  const warmupBatch = library.find(e => e.id === WARMUP_ROUTINE[0].exerciseId)?.batch ?? 0;
  const needsWarmup =
    backupBatch > 0 &&
    backupBatch < warmupBatch &&
    !backup.presets.some(p => isWarmupName(p.title));
  const warmupId = Math.max(0, ...backup.presets.map(p => p.id)) + 1;
  const warmupPreset: SelectPreset = {
    id: warmupId,
    title: WARMUP_TITLE,
    color: WARMUP_COLOR,
    locked: false,
    pinned: false,
    position: 0,
    archived: false,
    emoji: null,
  };

  return {
    ...backup,
    exercises: [
      ...backup.exercises.map(e => (mergedTo.has(e.id) ? { ...e, archived: true } : e)),
      ...added,
    ],
    presets: needsWarmup ? [...backup.presets, warmupPreset] : backup.presets,
    templateItems: [
      ...backup.templateItems.map(merge),
      ...(needsWarmup ? (warmupTemplateRows(warmupId, newId) as SelectTemplateItem[]) : []),
    ],
    workoutExercises: backup.workoutExercises.map(merge),
    exerciseGroupItems: backup.exerciseGroupItems.map(merge),
  };
};
