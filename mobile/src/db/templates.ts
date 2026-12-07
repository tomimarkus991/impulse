import { asc, count, eq, inArray } from "drizzle-orm";
import { db } from "../../app/_layout";
import { endLoneSupersets } from "./supersets";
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

/** Never touches sessions: they copied their targets at start. A superset left with one ends. */
export const removeTemplateItem = (id: string) => removeTemplateItems([id]);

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

/** Writes each item's own changes in one transaction (bulk edit, copy setup, rest for all). */
export const updateTemplateItems = (
  updates: { id: string; changes: Partial<TemplateItemInput> }[]
) => {
  if (!updates.length) return;
  db.transaction(tx => {
    for (const { id, changes } of updates) {
      if (Object.keys(changes).length)
        tx.update(templateItemsTable).set(changes).where(eq(templateItemsTable.id, id)).run();
    }
  });
  markDataChanged();
};

export const removeTemplateItems = (ids: string[]) => {
  if (!ids.length) return;
  db.transaction(tx => {
    tx.delete(templateItemsTable).where(inArray(templateItemsTable.id, ids)).run();
    endLoneSupersets(tx);
  });
  markDataChanged();
};

/**
 * Puts rows back exactly as they were, for an Undo: removed rows come back with their ids, changed
 * rows get every column back.
 */
export const restoreTemplateItems = (rows: SelectTemplateItem[]) => {
  if (!rows.length) return;
  db.transaction(tx => {
    for (const { id, ...rest } of rows) {
      tx.insert(templateItemsTable)
        .values({ id, ...rest })
        .onConflictDoUpdate({ target: templateItemsTable.id, set: rest })
        .run();
    }
  });
  markDataChanged();
};
