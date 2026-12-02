import { asc, eq, like } from "drizzle-orm";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import { newId } from "./ids";
import { equipmentTable, workoutSetSegmentsTable } from "./schema";
import type { SelectEquipment } from "./types";

export type EquipmentInput = Pick<
  SelectEquipment,
  "name" | "brand" | "strength" | "color" | "image" | "assistKg" | "assistKgMax"
>;

export const loadEquipment = () =>
  db.select().from(equipmentTable).orderBy(asc(equipmentTable.position));

export const createEquipment = async (input: EquipmentInput, position: number) => {
  const [row] = await db
    .insert(equipmentTable)
    .values({ ...input, id: newId(), type: "band", position })
    .returning();
  markDataChanged();
  return row;
};

export const updateEquipment = async (
  id: string,
  changes: Partial<EquipmentInput & { position: number; archived: boolean }>
) => {
  await db.update(equipmentTable).set(changes).where(eq(equipmentTable.id, id));
  markDataChanged();
};

/** Bands used in any logged segment are archived; unused ones are deleted. */
export const removeEquipment = async (id: string): Promise<"archived" | "deleted"> => {
  // bands is JSON text; a LIKE on the quoted id is exact because ids are UUIDs
  const used = await db
    .select({ id: workoutSetSegmentsTable.id })
    .from(workoutSetSegmentsTable)
    .where(like(workoutSetSegmentsTable.bands, `%"${id}"%`))
    .limit(1);

  if (used.length) {
    await updateEquipment(id, { archived: true });
    return "archived";
  }
  await db.delete(equipmentTable).where(eq(equipmentTable.id, id));
  markDataChanged();
  return "deleted";
};
