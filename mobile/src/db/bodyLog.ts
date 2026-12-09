import { and, asc, eq, gte, inArray, lt, lte } from "drizzle-orm";
import { db } from "../../app/_layout";
import { rescheduleBodyLogReminders } from "../notifications/bodyLogNotifications";
import { markDataChanged } from "../sync/upload";
import { bodyLogRows, goneUpdate, type BodyLogDraft, type Lasted } from "../workout/bodyLog";
import type { BodyRow } from "../workout/bodySpots";
import { entryOfRow, type PainEntry } from "../workout/pain";
import { newId } from "./ids";
import { bodyLogTable, painTable, presetsTable, workoutsTable } from "./schema";
import type { SelectBodyLog } from "./types";

export type LoggedBody = { log: SelectBodyLog; spots: PainEntry[] };

const listeners = new Set<() => void>();
/** Calendar marker, log lists and reminders refresh on this */
export const onBodyLogChange = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const changed = () => {
  markDataChanged();
  rescheduleBodyLogReminders();
  listeners.forEach(fn => fn());
};

/** A new log, or `id`'s log replaced with the draft (its spots too) */
export const saveBodyLog = (draft: BodyLogDraft, id?: string) => {
  const { log, pain } = bodyLogRows(draft, newId, id);
  db.transaction(tx => {
    if (id) {
      // Editing keeps goneOn when the log stays gone
      const old = tx.select().from(bodyLogTable).where(eq(bodyLogTable.id, id)).get();
      if (old?.status === "gone" && log.status === "gone") log.goneOn = old.goneOn;
      tx.delete(painTable).where(eq(painTable.logId, id)).run();
      tx.delete(bodyLogTable).where(eq(bodyLogTable.id, id)).run();
    }
    tx.insert(bodyLogTable).values(log).run();
    if (pain.length) tx.insert(painTable).values(pain).run();
  });
  changed();
  return log.id;
};

export const markGone = (id: string, lasted: Lasted | null, now = new Date()) => {
  db.update(bodyLogTable).set(goneUpdate(lasted, now)).where(eq(bodyLogTable.id, id)).run();
  changed();
};

export const deleteBodyLog = (id: string) => {
  db.transaction(tx => {
    tx.delete(painTable).where(eq(painTable.logId, id)).run();
    tx.delete(bodyLogTable).where(eq(bodyLogTable.id, id)).run();
  });
  changed();
};

const withSpots = async (logs: SelectBodyLog[]): Promise<LoggedBody[]> => {
  if (!logs.length) return [];
  const rows = await db
    .select()
    .from(painTable)
    .where(
      inArray(
        painTable.logId,
        logs.map(l => l.id)
      )
    );
  return logs.map(log => ({
    log,
    spots: rows.filter(r => r.logId === log.id).flatMap(r => entryOfRow(r) ?? []),
  }));
};

/** Logs that started on `date` */
export const loadDayLogs = async (date: string) =>
  withSpots(await db.select().from(bodyLogTable).where(eq(bodyLogTable.date, date)));

/** Ongoing logs that started before `date` (all ongoing logs when omitted), oldest first */
export const loadOngoing = async (date?: string) =>
  withSpots(
    await db
      .select()
      .from(bodyLogTable)
      .where(
        date
          ? and(eq(bodyLogTable.status, "ongoing"), lt(bodyLogTable.date, date))
          : eq(bodyLogTable.status, "ongoing")
      )
      .orderBy(asc(bodyLogTable.date))
  );

export const loadBodyLog = async (id: string) =>
  (await withSpots(await db.select().from(bodyLogTable).where(eq(bodyLogTable.id, id))))[0] ?? null;

/** Days in [from, to] a log started on, for the calendar's 🩹 */
export const loadBodyLogDates = async (from: string, to: string) =>
  new Set(
    (
      await db
        .selectDistinct({ date: bodyLogTable.date })
        .from(bodyLogTable)
        .where(and(gte(bodyLogTable.date, from), lte(bodyLogTable.date, to)))
    ).map(r => r.date)
  );

/** Pain rows since `from` with their log's state and their workout's title, for the Body section */
export const loadBodyRows = async (from: string): Promise<BodyRow[]> => {
  const rows = await db
    .select({
      date: painTable.date,
      kind: painTable.kind,
      part: painTable.part,
      side: painTable.side,
      score: painTable.score,
      reason: painTable.reason,
      setId: painTable.setId,
      workoutExerciseId: painTable.workoutExerciseId,
      logId: painTable.logId,
      logStatus: bodyLogTable.status,
      logLasted: bodyLogTable.lasted,
      cause: bodyLogTable.cause,
      workoutId: painTable.workoutId,
      workoutTitle: presetsTable.title,
    })
    .from(painTable)
    .leftJoin(bodyLogTable, eq(bodyLogTable.id, painTable.logId))
    .leftJoin(workoutsTable, eq(workoutsTable.id, painTable.workoutId))
    .leftJoin(presetsTable, eq(presetsTable.id, workoutsTable.presetId))
    .where(gte(painTable.date, from));
  // kind and side are stored as text; the pain writers only store these values
  return rows as BodyRow[];
};
