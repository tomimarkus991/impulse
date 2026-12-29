import { addDays } from "date-fns";
import { and, asc, eq, gte, inArray, lt, lte, ne, or } from "drizzle-orm";
import { db } from "../../app/_layout";
import { rescheduleBodyLogReminders } from "../notifications/bodyLogNotifications";
import { markDataChanged } from "../sync/upload";
import {
  bodyLogRows,
  goneUpdate,
  type BodyLogDraft,
  type BodyLogStatus,
  type Lasted,
  type Severity,
} from "../workout/bodyLog";
import type { BodyRow } from "../workout/bodySpots";
import { entryOfRow, type PainEntry } from "../workout/pain";
import { lastedFrom } from "../workout/stillThere";
import { newId } from "./ids";
import { fromYmd, ymd } from "../workout/guardrails/history";
import {
  UNWELL_RECENT_DAYS,
  unwellDays,
  unwellOffer,
  type UnwellLog,
} from "../workout/unwellOffer";
import { bodyLogTable, painTable, presetsTable, workoutsTable } from "./schema";
import type { SelectBodyLog } from "./types";

export type LoggedBody = { log: SelectBodyLog; spots: PainEntry[] };

const listeners = new Set<() => void>();
/** Calendar marker, log lists and reminders refresh on this */
export const onBodyLogChange = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
/** Refreshes reminders and listeners without marking data changed, e.g. after a restore */
export const notifyBodyLogChange = () => {
  rescheduleBodyLogReminders();
  listeners.forEach(fn => fn());
};
const changed = () => {
  markDataChanged();
  notifyBodyLogChange();
};

/** A new log, or `id`'s log replaced with the draft (its spots too) */
export const saveBodyLog = (draft: BodyLogDraft, id?: string, now = new Date()) => {
  const { log, pain } = bodyLogRows(draft, newId, id);
  db.transaction(tx => {
    if (id) {
      // Editing keeps goneOn when the log stays gone; an ongoing log edited to gone went today.
      // An Unwell log's picked Ended day wins over both
      const old = tx.select().from(bodyLogTable).where(eq(bodyLogTable.id, id)).get();
      if (log.goneOn == null) {
        if (old?.status === "gone" && log.status === "gone") log.goneOn = old.goneOn;
        if (old?.status === "ongoing" && log.status === "gone") log.goneOn = ymd(now);
      }
      tx.delete(painTable).where(eq(painTable.logId, id)).run();
      tx.delete(bodyLogTable).where(eq(bodyLogTable.id, id)).run();
    }
    tx.insert(bodyLogTable).values(log).run();
    if (pain.length) tx.insert(painTable).values(pain).run();
  });
  changed();
  return log.id;
};

export type UnwellInput = {
  date: string;
  severity: Severity;
  status: BodyLogStatus;
  /** The day it went (yyyy-MM-dd) when gone and picked; else as saveBodyLog decides */
  goneOn?: string | null;
};

/** Saves feeling unwell, into the ongoing Unwell log when there is one, so there is never a second */
export const saveUnwell = (u: UnwellInput, now = new Date()) => {
  const open = db
    .select()
    .from(bodyLogTable)
    .where(and(eq(bodyLogTable.kind, "unwell"), eq(bodyLogTable.status, "ongoing")))
    .get();
  return saveBodyLog(
    {
      date: u.date,
      kind: "unwell",
      spots: [],
      cause: null,
      note: open?.note ?? "",
      status: u.status,
      lasted: null,
      severity: u.severity,
      goneOn: u.goneOn,
    },
    open?.id,
    now
  );
};

/** Closes a log still ongoing; an old notification can't overwrite one already gone */
export const markGone = (id: string, lasted: Lasted | null, now = new Date()) => {
  db.update(bodyLogTable)
    .set(goneUpdate(lasted, now))
    .where(and(eq(bodyLogTable.id, id), eq(bodyLogTable.status, "ongoing")))
    .run();
  changed();
};

/**
 * "It's gone" from a notification or a day's list: a log from before today closes at once, with
 * how long it lasted counted from its start (true); on the day it started, false, and the caller
 * asks how long
 */
export const markGoneByDate = (id: string, now = new Date()) => {
  const log = db.select().from(bodyLogTable).where(eq(bodyLogTable.id, id)).get();
  const lasted = log ? lastedFrom(log.date, now) : null;
  if (!log || !lasted) return false;
  markGone(id, lasted, now);
  return true;
};

/** Undo for "It's gone": the log is still there again, with no lasted or gone day */
export const reopenLog = (id: string) => {
  db.update(bodyLogTable)
    .set({ status: "ongoing", lasted: null, goneOn: null })
    .where(eq(bodyLogTable.id, id))
    .run();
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

/** What the calendar marks on a day: a plaster for pain or feeling off, hands for a massage, a blanket for Unwell */
export type BodyLogMark = { pain: boolean; massage: boolean; unwell: boolean };

/**
 * Days in [from, to] with a mark: the day a pain or massage log started on, and every day an
 * Unwell log covers (until it went, or today while it is still there)
 */
export const loadBodyLogDates = async (from: string, to: string, now = new Date()) => {
  const [rows, unwell] = await Promise.all([
    db
      .selectDistinct({ date: bodyLogTable.date, kind: bodyLogTable.kind })
      .from(bodyLogTable)
      .where(
        and(
          gte(bodyLogTable.date, from),
          lte(bodyLogTable.date, to),
          ne(bodyLogTable.kind, "unwell")
        )
      ),
    loadUnwellLogs(),
  ]);
  const marks = new Map<string, BodyLogMark>();
  const markOf = (day: string) => {
    const mark = marks.get(day) ?? { pain: false, massage: false, unwell: false };
    marks.set(day, mark);
    return mark;
  };
  for (const r of rows) {
    if (r.kind === "massage") markOf(r.date).massage = true;
    else markOf(r.date).pain = true;
  }
  for (const day of unwellDays(unwell, from, to, now)) markOf(day).unwell = true;
  return marks;
};

const unwellColumns = {
  id: bodyLogTable.id,
  date: bodyLogTable.date,
  status: bodyLogTable.status,
  goneOn: bodyLogTable.goneOn,
  severity: bodyLogTable.severity,
};

/** Every Unwell log, for the calendar's marks and the lighter workout offer */
export const loadUnwellLogs = async (): Promise<UnwellLog[]> =>
  db.select(unwellColumns).from(bodyLogTable).where(eq(bodyLogTable.kind, "unwell"));

/**
 * The lighter workout offer due at the start of `workoutId`, from the Unwell logs, the days of
 * the other workouts trained since the oldest of them, and the calendar's recent Sick days
 */
export const loadUnwellOffer = async (workoutId: string, now = new Date()) => {
  const logs = await loadUnwellLogs();
  const recent = ymd(addDays(now, -UNWELL_RECENT_DAYS));
  const oldest = logs.reduce((min, l) => (l.date < min ? l.date : min), recent);
  // startedAt is UTC: a day earlier keeps a workout started just after local midnight
  const since = ymd(addDays(fromYmd(oldest), -1));
  const rows = await db
    .select({ status: workoutsTable.status, startedAt: workoutsTable.startedAt })
    .from(workoutsTable)
    .where(and(ne(workoutsTable.id, workoutId), gte(workoutsTable.startedAt, since)));
  const day = (r: { startedAt: string }) => ymd(new Date(r.startedAt));
  return unwellOffer({
    logs,
    sickDays: rows.filter(r => r.status === "sick").map(day),
    workoutDays: rows.filter(r => r.status === "finished" || r.status === "active").map(day),
    today: now,
  });
};

/** Pain rows since `from` (and every row of a log still ongoing) with their log's state and their workout's title, for the Body section */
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
      logGoneOn: bodyLogTable.goneOn,
      cause: bodyLogTable.cause,
      workoutId: painTable.workoutId,
      workoutTitle: presetsTable.title,
    })
    .from(painTable)
    .leftJoin(bodyLogTable, eq(bodyLogTable.id, painTable.logId))
    .leftJoin(workoutsTable, eq(workoutsTable.id, painTable.workoutId))
    .leftJoin(presetsTable, eq(presetsTable.id, workoutsTable.presetId))
    .where(or(gte(painTable.date, from), eq(bodyLogTable.status, "ongoing")));
  // kind and side are stored as text; the pain writers only store these values
  return rows as BodyRow[];
};

/** Every Unwell, pain and feels-off log, for the weight chart's bands */
export const loadTimeOffLogs = () =>
  db
    .select({
      date: bodyLogTable.date,
      kind: bodyLogTable.kind,
      status: bodyLogTable.status,
      lasted: bodyLogTable.lasted,
      goneOn: bodyLogTable.goneOn,
    })
    .from(bodyLogTable)
    .where(inArray(bodyLogTable.kind, ["unwell", "pain", "off"]));
