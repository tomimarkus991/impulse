import { format } from "date-fns";
import * as DocumentPicker from "expo-document-picker";
import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { db } from "../../app/_layout";
import {
  bodyLogTable,
  equipmentTable,
  eventsTable,
  exerciseGroupItemTable,
  exerciseGroupTable,
  exercisesTable,
  foodLogTable,
  goalTable,
  guardrailActionTable,
  loadPlanEventTable,
  loadPlanTable,
  measurementSessionTable,
  measurementTable,
  painTable,
  presetsTable,
  templateItemsTable,
  waterLogTable,
  weighInTable,
  workoutExercisesTable,
  workoutSetSegmentsTable,
  workoutSetsTable,
  workoutsTable,
} from "../db/schema";
import { notifyBodyLogChange } from "../db/bodyLog";
import { bumpDataVersion } from "../db/dataVersion";
import { seedExercises } from "../db/seed/seedExercises";
import { cancelMeasureReminder } from "../notifications/measureReminder";
import { buildLocalSnapshot } from "../sync/localSnapshot";
import { clearRestTimer } from "../workout/restTimerStore";
import { newId } from "../db/ids";
import { Backup, parseBackup } from "./backup";
import { upgradeBackup } from "./upgradeBackup";

// Keeps each insert well under SQLite's bound-parameter limit
const INSERT_CHUNK = 500;

const chunks = <T>(items: T[]) => {
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += INSERT_CHUNK)
    result.push(items.slice(i, i + INSERT_CHUNK));
  return result;
};

const buildBackupFile = async () => {
  const now = new Date();
  const backup = await buildLocalSnapshot(now);

  return {
    name: `impulse-backup-${format(now, "yyyy-MM-dd-HHmm")}.json`,
    contents: JSON.stringify(backup),
    events: backup.events.length,
    presets: backup.presets.length,
  };
};

const isPickerCancelled = (error: unknown) =>
  error instanceof Error && /cancel/i.test(error.message);

/**
 * Lets the user pick a folder (e.g. Downloads) and saves the backup there.
 * Resolves null when they cancel the folder picker.
 */
export const saveBackupToFolder = async () => {
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync();
  } catch (error) {
    if (isPickerCancelled(error)) return null;
    throw error;
  }

  const backup = await buildBackupFile();
  folder.createFile(backup.name, "application/json").write(backup.contents);

  return backup;
};

/**
 * Writes the backup to the app's cache and opens the system share sheet, so it can go to Drive,
 * email or another app. Resolves when the sheet closes.
 */
export const shareBackup = async () => {
  const backup = await buildBackupFile();
  const file = new File(Paths.cache, backup.name);
  if (file.exists) file.delete();
  file.create();
  file.write(backup.contents);
  await Sharing.shareAsync(file.uri, {
    mimeType: "application/json",
    dialogTitle: "Share backup",
    UTI: "public.json",
  });
  return backup;
};

/** Lets the user pick a backup file. Resolves null when they cancel; throws BackupError on bad files. */
export const pickBackup = async (): Promise<Backup | null> => {
  const result = await DocumentPicker.getDocumentAsync({
    type: ["application/json", "text/plain", "*/*"],
    copyToCacheDirectory: true,
  });

  if (result.canceled) return null;

  return parseBackup(await new File(result.assets[0].uri).text());
};

// Parents before children on insert; children before parents on delete
const TABLES = [
  [presetsTable, "presets"],
  [eventsTable, "events"],
  [equipmentTable, "equipment"],
  [exercisesTable, "exercises"],
  [templateItemsTable, "templateItems"],
  [exerciseGroupTable, "exerciseGroups"],
  [exerciseGroupItemTable, "exerciseGroupItems"],
  [workoutsTable, "workouts"],
  [workoutExercisesTable, "workoutExercises"],
  [workoutSetsTable, "workoutSets"],
  [workoutSetSegmentsTable, "workoutSetSegments"],
  [bodyLogTable, "bodyLogs"],
  [painTable, "pain"],
  [goalTable, "goals"],
  [guardrailActionTable, "guardrailActions"],
  [measurementSessionTable, "measurementSessions"],
  [measurementTable, "measurements"],
  [weighInTable, "weighIns"],
  [loadPlanTable, "loadPlans"],
  [loadPlanEventTable, "loadPlanEvents"],
  [foodLogTable, "foodLogs"],
  [waterLogTable, "waterLogs"],
] as const;

/** Replaces all local data with the backup's contents in one transaction. */
export const restoreBackup = async (original: Backup) => {
  await clearRestTimer();
  // A backup from an older app version gets what this version's updates added since
  const backup = upgradeBackup(original, newId);

  db.transaction(tx => {
    for (const [table] of [...TABLES].reverse()) tx.delete(table).run();

    for (const [table, key] of TABLES) {
      const rows = backup[key] as Record<string, unknown>[];
      // drizzle can't infer a union of tables here, so the row type is widened
      for (const chunk of chunks(rows))
        tx.insert(table)
          .values(chunk as never)
          .run();
    }
  });

  // A restore from the server never calls markDataChanged
  bumpDataVersion();
  // Restored logs need their reminders, and open lists and the calendar need a reload
  notifyBodyLogChange();
  // A "measure tomorrow" reminder was set for the replaced data's workouts
  await cancelMeasureReminder();

  // A v1 file has no exercises, so the library would be empty
  if (backup.sourceVersion === 1) await seedExercises({ force: true });
};
