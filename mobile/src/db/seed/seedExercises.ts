import { eq } from "drizzle-orm";
import { Storage } from "expo-sqlite/kv-store";
import { db } from "../../../app/_layout";
import { markDataChanged } from "../../sync/upload";
import { exercisesTable } from "../schema";
import seed from "./exercises.json";
import { planLibraryUpdates } from "./libraryUpdates";

/** Set by app versions that seeded the whole library once, before ids were tracked. */
const LEGACY_SEEDED_KEY = "exercises.seeded";
/** JSON list of library exercise ids this phone has received, kept even after the user deletes one. */
const SEEDED_IDS_KEY = "exercises.seededIds";

type LibraryExercise = (typeof seed)[number];

const INSERT_CHUNK = 100;

/**
 * Which library exercises to insert, and the received ids to store afterwards.
 * Each library exercise is inserted once per phone: one the user deleted stays deleted.
 * A phone seeded before ids were tracked has received batch 1 (the original library).
 * `force` (a v1 restore, which wipes all exercises) inserts the whole library again.
 */
export const planSeed = <T extends Pick<LibraryExercise, "id" | "batch">>(
  library: T[],
  storedIds: string[] | null,
  legacySeeded: boolean,
  force = false
) => {
  const received =
    storedIds ?? (legacySeeded ? library.filter(e => e.batch === 1).map(e => e.id) : []);
  const done = new Set(received);
  const insert = force ? library : library.filter(e => !done.has(e.id));
  return { insert, received: [...new Set([...received, ...insert.map(e => e.id)])] };
};

const readIds = (): string[] | null => {
  try {
    const raw = Storage.getItemSync(SEEDED_IDS_KEY);
    return raw ? (JSON.parse(raw) as string[]) : null;
  } catch {
    return null;
  }
};

/**
 * Adds library exercises this phone hasn't received yet: all of them on a fresh install, and
 * the new ones after an app update grows the library. New library exercises must get a new
 * id and the next `batch` number; ids are never reused.
 * Then overwrites the phone's copy of library exercises whose name, kind, per side, load style,
 * pattern or areas changed in the library. Users can't edit library exercises, so these
 * columns always follow the library (dev-build edits to them are lost on the next start).
 */
export const seedExercises = async ({ force = false } = {}) => {
  const { insert, received } = planSeed(
    seed,
    readIds(),
    !!Storage.getItemSync(LEGACY_SEEDED_KEY),
    force
  );

  // Only the phone's columns; muscles, instructions, batch and priority describe the library.
  // Chunks keep each statement well under SQLite's limit on bound values.
  const rows = insert.map(e => ({
    id: e.id,
    name: e.name,
    kind: e.kind,
    perSide: e.perSide,
    loadStyle: e.loadStyle,
    pattern: e.pattern,
    areas: JSON.stringify(e.areas),
  }));
  for (let i = 0; i < rows.length; i += INSERT_CHUNK) {
    await db
      .insert(exercisesTable)
      .values(rows.slice(i, i + INSERT_CHUNK))
      .onConflictDoNothing();
  }
  Storage.setItemSync(SEEDED_IDS_KEY, JSON.stringify(received));

  const updates = planLibraryUpdates(
    seed,
    db
      .select({
        id: exercisesTable.id,
        name: exercisesTable.name,
        kind: exercisesTable.kind,
        perSide: exercisesTable.perSide,
        loadStyle: exercisesTable.loadStyle,
        pattern: exercisesTable.pattern,
        areas: exercisesTable.areas,
      })
      .from(exercisesTable)
      .all()
  );
  if (updates.length) {
    db.transaction(tx => {
      for (const { id, ...columns } of updates) {
        tx.update(exercisesTable).set(columns).where(eq(exercisesTable.id, id)).run();
      }
    });
  }

  // Existing installs get the new and changed exercises on the server with the next upload
  if (rows.length || updates.length) markDataChanged();
};
