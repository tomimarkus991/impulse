import { db } from "../../app/_layout";
import type { ShareImportPlan } from "../share/share";
import { markDataChanged } from "../sync/upload";
import { exercisesTable, presetsTable, templateItemsTable } from "./schema";

/** Adds a shared workout as an ordinary preset (see share/planShareImport), all or nothing. */
export const saveShareImport = (plan: ShareImportPlan) => {
  db.transaction(tx => {
    for (const exercise of plan.newExercises) {
      tx.insert(exercisesTable).values(exercise).onConflictDoNothing().run();
    }
    tx.insert(presetsTable).values(plan.preset).run();
    if (plan.templateItems.length) tx.insert(templateItemsTable).values(plan.templateItems).run();
  });
  markDataChanged();
  return plan.preset;
};
