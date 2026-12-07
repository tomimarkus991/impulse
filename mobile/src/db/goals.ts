import { eq, isNull } from "drizzle-orm";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import { newId } from "./ids";
import { goalTable } from "./schema";
import type { CreateGoal, SelectGoal } from "./types";

/** The goals not deleted, oldest first. */
export const loadGoals = (): Promise<SelectGoal[]> =>
  db.select().from(goalTable).where(isNull(goalTable.archivedAt)).orderBy(goalTable.createdAt);

/** Saves a new goal; its createdAt is now, so only later sets can unlock it (spec 3.5). */
export const createGoal = async (
  goal: Omit<CreateGoal, "id" | "createdAt" | "archivedAt">,
  now = new Date()
): Promise<SelectGoal> => {
  const row: SelectGoal = {
    exerciseId: goal.exerciseId,
    metric: goal.metric,
    value: goal.value,
    minReps: goal.minReps ?? null,
    tier: goal.tier,
    id: newId(),
    createdAt: now.toISOString(),
    archivedAt: null,
  };
  await db.insert(goalTable).values(row);
  markDataChanged();
  return row;
};

/** "Delete goal": hides it but keeps the row, as spec 3.5 says. */
export const archiveGoal = async (id: string, now = new Date()) => {
  await db.update(goalTable).set({ archivedAt: now.toISOString() }).where(eq(goalTable.id, id));
  markDataChanged();
};
