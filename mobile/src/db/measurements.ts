import { and, desc, eq, isNotNull } from "drizzle-orm";
import { db } from "../../app/_layout";
import type { Side, SiteKey } from "../measure/sites";
import { sessionWeighIn, type SiteEntry } from "../measure/rules";
import { ymd } from "../workout/guardrails/history";
import { markDataChanged } from "../sync/upload";
import { newId } from "./ids";
import { measurementSessionTable, measurementTable, weighInTable, workoutsTable } from "./schema";
import type { SelectMeasurementSession, SelectWeighIn } from "./types";

const listeners = new Set<() => void>();
/** The Progress card, history and weigh-in views refresh on this */
export const onMeasureChange = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const changed = () => {
  markDataChanged();
  listeners.forEach(fn => fn());
};

export type SessionDraft = {
  at: Date;
  pumped: boolean;
  hoursSinceWorkout: number | null;
  /** The bodyweight step's value (null when skipped) and today's existing weigh-in */
  weighInKg: number | null;
  todayKg: number | null;
  values: { site: SiteKey; side: Side; cm: number; cm2: number | null }[];
};

/** Newest first */
export const loadWeighIns = (): SelectWeighIn[] =>
  db.select().from(weighInTable).orderBy(desc(weighInTable.at)).all();

export const loadLatestWeighIn = (): SelectWeighIn | null =>
  db.select().from(weighInTable).orderBy(desc(weighInTable.at)).limit(1).get() ?? null;

/** The newest weigh-in of the local day */
export const loadTodayWeighIn = (now = new Date()): SelectWeighIn | null =>
  loadWeighIns().find(w => ymd(new Date(w.at)) === ymd(now)) ?? null;

/** Saves many weigh-ins at once (a pasted list), with one change signal for the lot */
export const saveWeighIns = (list: { kg: number; at: Date }[]) => {
  if (list.length === 0) return;
  db.transaction(tx => {
    for (const { kg, at } of list) {
      tx.insert(weighInTable)
        .values({
          id: newId(),
          at: at.toISOString(),
          kg,
          source: "quick",
          measurementSessionId: null,
        })
        .run();
    }
  });
  changed();
};

export const saveWeighIn = (kg: number, at = new Date()) => {
  const id = newId();
  db.insert(weighInTable)
    .values({ id, at: at.toISOString(), kg, source: "quick", measurementSessionId: null })
    .run();
  changed();
  return id;
};

export const updateWeighIn = (id: string, kg: number) => {
  db.update(weighInTable).set({ kg }).where(eq(weighInTable.id, id)).run();
  changed();
};

export const deleteWeighIn = (id: string) => {
  db.delete(weighInTable).where(eq(weighInTable.id, id)).run();
  changed();
};

/** The session, its measurements and (if it differs from today's) its weigh-in, in one transaction */
export const saveSession = (d: SessionDraft) => {
  const id = newId();
  const at = d.at.toISOString();
  db.transaction(tx => {
    tx.insert(measurementSessionTable)
      .values({ id, at, pumped: d.pumped, hoursSinceWorkout: d.hoursSinceWorkout })
      .run();
    if (d.values.length) {
      tx.insert(measurementTable)
        .values(d.values.map(v => ({ id: newId(), sessionId: id, ...v })))
        .run();
    }
    if (d.weighInKg != null && sessionWeighIn(d.todayKg, d.weighInKg)) {
      tx.insert(weighInTable)
        .values({ id: newId(), at, kg: d.weighInKg, source: "session", measurementSessionId: id })
        .run();
    }
  });
  changed();
  return id;
};

/** Deletes the session and its measurements; its weigh-in stays, unlinked */
export const deleteSession = (id: string) => {
  db.transaction(tx => {
    tx.update(weighInTable)
      .set({ measurementSessionId: null })
      .where(eq(weighInTable.measurementSessionId, id))
      .run();
    tx.delete(measurementTable).where(eq(measurementTable.sessionId, id)).run();
    tx.delete(measurementSessionTable).where(eq(measurementSessionTable.id, id)).run();
  });
  changed();
};

/** Newest first */
export const loadSessions = (): SelectMeasurementSession[] =>
  db.select().from(measurementSessionTable).orderBy(desc(measurementSessionTable.at)).all();

/** Every measurement joined with its session's at and pumped, oldest first */
export const loadSiteEntries = (): (SiteEntry & { sessionId: string })[] =>
  db
    .select({
      sessionId: measurementTable.sessionId,
      at: measurementSessionTable.at,
      pumped: measurementSessionTable.pumped,
      site: measurementTable.site,
      side: measurementTable.side,
      cm: measurementTable.cm,
      cm2: measurementTable.cm2,
    })
    .from(measurementTable)
    .innerJoin(measurementSessionTable, eq(measurementTable.sessionId, measurementSessionTable.id))
    .orderBy(measurementSessionTable.at)
    .all() as (SiteEntry & { sessionId: string })[];

/** When the latest finished workout ended, for the pump check (spec 8 §3.3 step 2) */
export const loadLastFinishedAt = (): string | null =>
  db
    .select({ finishedAt: workoutsTable.finishedAt })
    .from(workoutsTable)
    .where(and(eq(workoutsTable.status, "finished"), isNotNull(workoutsTable.finishedAt)))
    .orderBy(desc(workoutsTable.finishedAt))
    .limit(1)
    .get()?.finishedAt ?? null;
