import { and, eq, inArray, isNull } from "drizzle-orm";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import { entriesFromRows, painRows, type PainEntry } from "../workout/pain";
import { newId } from "./ids";
import { painTable } from "./schema";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** The set's pain rows replaced by `entries` (none removes them). */
export const replaceSetPain = (
  tx: Tx,
  set: { id: string; workoutId: string; date: string },
  entries: PainEntry[]
) => {
  tx.delete(painTable).where(eq(painTable.setId, set.id)).run();
  if (entries.length)
    tx.insert(painTable)
      .values(painRows(entries, { date: set.date, setId: set.id, workoutId: set.workoutId }, newId))
      .run();
};

export const deletePainForSets = (tx: Tx, setIds: string[]) => {
  if (setIds.length) tx.delete(painTable).where(inArray(painTable.setId, setIds)).run();
};

/** Every pain row of a workout: its sets' and, for an injured outcome, the day's spots. */
export const deletePainForWorkout = (tx: Tx, workoutId: string) => {
  tx.delete(painTable).where(eq(painTable.workoutId, workoutId)).run();
};

/** Pain entries per set id. */
export const loadPainForSets = async (setIds: string[]) => {
  const result = new Map<string, PainEntry[]>();
  if (!setIds.length) return result;
  const rows = await db.select().from(painTable).where(inArray(painTable.setId, setIds));
  const bySet = new Map<string, typeof rows>();
  for (const r of rows) {
    if (!r.setId) continue;
    bySet.set(r.setId, [...(bySet.get(r.setId) ?? []), r]);
  }
  for (const [id, list] of bySet) result.set(id, entriesFromRows(list));
  return result;
};

/** A day's own pain (never set pain): an injured outcome's spots (workoutId) or, without one, "Log pain" rows for the date. */
const dayWhere = (date: string, workoutId: string | null) =>
  workoutId
    ? and(eq(painTable.workoutId, workoutId), isNull(painTable.setId))
    : and(eq(painTable.date, date), isNull(painTable.workoutId), isNull(painTable.setId));

export const loadDayPain = async (date: string, workoutId: string | null) =>
  entriesFromRows(await db.select().from(painTable).where(dayWhere(date, workoutId)));

export const saveDayPain = (date: string, workoutId: string | null, entries: PainEntry[]) => {
  db.transaction(tx => {
    tx.delete(painTable).where(dayWhere(date, workoutId)).run();
    if (entries.length)
      tx.insert(painTable)
        .values(painRows(entries, { date, workoutId: workoutId ?? undefined }, newId))
        .run();
  });
  markDataChanged();
};
