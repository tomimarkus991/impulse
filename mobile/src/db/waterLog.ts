import { and, asc, eq, gte, lt } from "drizzle-orm";
import { addDays, startOfDay } from "date-fns";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import { newId } from "./ids";
import { waterLogTable } from "./schema";
import type { SelectWaterLog } from "./types";

const listeners = new Set<() => void>();
/** The Food today card's water row refreshes on this */
export const onWaterChange = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const changed = () => {
  markDataChanged();
  listeners.forEach(fn => fn());
};

export type WaterDay = { entries: SelectWaterLog[]; totalMl: number };

/** The local day's drinks, oldest first, and their total; a new day starts at local midnight */
export const loadDayWater = (day = new Date()): WaterDay => {
  const from = startOfDay(day);
  const entries = db
    .select()
    .from(waterLogTable)
    .where(
      and(
        gte(waterLogTable.at, from.toISOString()),
        lt(waterLogTable.at, addDays(from, 1).toISOString())
      )
    )
    .orderBy(asc(waterLogTable.at))
    .all();
  return { entries, totalMl: entries.reduce((sum, e) => sum + e.ml, 0) };
};

export const addWater = (ml: number, at = new Date()) => {
  const id = newId();
  db.insert(waterLogTable).values({ id, at: at.toISOString(), ml }).run();
  changed();
  return id;
};

/** Removes the day's newest drink; false when there is none today */
export const undoLastWater = (day = new Date()): boolean => {
  const last = loadDayWater(day).entries.at(-1);
  if (!last) return false;
  db.delete(waterLogTable).where(eq(waterLogTable.id, last.id)).run();
  changed();
  return true;
};
