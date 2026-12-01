import { Storage } from "expo-sqlite/kv-store";
import { db } from "../../../app/_layout";
import { markDataChanged } from "../../sync/upload";
import { exercisesTable } from "../schema";
import seed from "./exercises.json";

const SEEDED_KEY = "exercises.seeded";

/**
 * Inserts the seed exercises once. The kv flag keeps the seed from coming back after the
 * user deletes exercises; `force` (v1 restore, which wipes all exercises) ignores it.
 */
export const seedExercises = async ({ force = false } = {}) => {
  if (!force && Storage.getItemSync(SEEDED_KEY)) return;

  await db
    .insert(exercisesTable)
    .values(seed.map(e => ({ ...e, areas: JSON.stringify(e.areas) })))
    .onConflictDoNothing();

  Storage.setItemSync(SEEDED_KEY, "1");
  // Existing installs get the exercises on the server with the next upload
  markDataChanged();
};
