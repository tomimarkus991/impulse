import { asc, count, eq } from "drizzle-orm";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import { newId } from "./ids";
import { templateItemsTable } from "./schema";
import type { SelectTemplateItem } from "./types";

export type TemplateItemInput = Omit<SelectTemplateItem, "id">;

export const loadTemplate = (presetId: number) =>
  db
    .select()
    .from(templateItemsTable)
    .where(eq(templateItemsTable.presetId, presetId))
    .orderBy(asc(templateItemsTable.position));

/** How many exercises each preset's template has, keyed by preset id. */
export const loadTemplateCounts = async () => {
  const rows = await db
    .select({ presetId: templateItemsTable.presetId, total: count() })
    .from(templateItemsTable)
    .groupBy(templateItemsTable.presetId);

  return new Map(rows.map(row => [row.presetId, row.total]));
};

export const addTemplateItem = async (input: TemplateItemInput) => {
  const [row] = await db
    .insert(templateItemsTable)
    .values({ ...input, id: newId() })
    .returning();
  markDataChanged();
  return row;
};

export const updateTemplateItem = async (id: string, changes: Partial<TemplateItemInput>) => {
  await db.update(templateItemsTable).set(changes).where(eq(templateItemsTable.id, id));
  markDataChanged();
};

/** Never touches sessions: they copied their targets at start. */
export const removeTemplateItem = async (id: string) => {
  await db.delete(templateItemsTable).where(eq(templateItemsTable.id, id));
  markDataChanged();
};

/** Writes many position/section/group changes at once (reorder, group, ungroup). */
export const saveTemplateLayout = (
  changes: {
    id: string;
    position: number;
    section: string;
    supersetGroup: string | null;
    /** null when a move into Warm-up drops the rest */
    restSec?: null;
  }[]
) => {
  db.transaction(tx => {
    for (const { id, ...rest } of changes) {
      tx.update(templateItemsTable).set(rest).where(eq(templateItemsTable.id, id)).run();
    }
  });
  markDataChanged();
};
