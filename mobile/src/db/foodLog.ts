import { and, asc, eq, gte, lt } from "drizzle-orm";
import { addDays, startOfDay } from "date-fns";
import { db } from "../../app/_layout";
import type { FoodSource, Macros, Meal } from "../food/meals";
import { markDataChanged } from "../sync/upload";
import { newId } from "./ids";
import { foodLogTable } from "./schema";
import type { SelectFoodLog } from "./types";

const listeners = new Set<() => void>();
/** The Food today card refreshes on this */
export const onFoodChange = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const changed = () => {
  markDataChanged();
  listeners.forEach(fn => fn());
};

export type FoodDraft = Macros & {
  at: Date;
  meal: Meal;
  description: string;
  source: FoodSource;
};

/** The local day's meals, oldest first */
export const loadDayFood = (day = new Date()): SelectFoodLog[] => {
  const from = startOfDay(day);
  return db
    .select()
    .from(foodLogTable)
    .where(
      and(
        gte(foodLogTable.at, from.toISOString()),
        lt(foodLogTable.at, addDays(from, 1).toISOString())
      )
    )
    .orderBy(asc(foodLogTable.at))
    .all();
};

export const saveFood = (d: FoodDraft) => {
  const id = newId();
  db.insert(foodLogTable)
    .values({ id, ...d, at: d.at.toISOString() })
    .run();
  changed();
  return id;
};

export const deleteFood = (id: string) => {
  db.delete(foodLogTable).where(eq(foodLogTable.id, id)).run();
  changed();
};

/** A fix after logging: the name, numbers and meal; the time and source stay */
export const updateFood = (id: string, d: Macros & { meal: Meal; description: string }) => {
  db.update(foodLogTable).set(d).where(eq(foodLogTable.id, id)).run();
  changed();
};
