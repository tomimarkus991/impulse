import { and, eq, inArray, ne } from "drizzle-orm";
import type { db } from "../../app/_layout";
import { fromTimedTarget } from "../workout/timedRows";
import { exercisesTable, templateItemsTable } from "./schema";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Routine rows among `ids` that are timed but not in Warm-up: their seconds go back to the
 * exercise's own unit and the flag clears (warm-up timer spec 2.2a). Callers pass rows that just
 * moved to another section; a played Main row is timed in place, and a copy keeps its timing.
 */
export const untimeTemplateRows = (tx: Tx, ids: string[]) => {
  if (!ids.length) return;
  const rows = tx
    .select({ item: templateItemsTable, kind: exercisesTable.kind })
    .from(templateItemsTable)
    .innerJoin(exercisesTable, eq(exercisesTable.id, templateItemsTable.exerciseId))
    .where(
      and(
        inArray(templateItemsTable.id, ids),
        eq(templateItemsTable.timed, true),
        ne(templateItemsTable.section, "warmup")
      )
    )
    .all();
  for (const { item, kind } of rows)
    tx.update(templateItemsTable)
      .set({ timed: false, ...fromTimedTarget(kind, item.targetMin, item.targetMax) })
      .where(eq(templateItemsTable.id, item.id))
      .run();
};
