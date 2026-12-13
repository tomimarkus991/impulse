import { and, asc, count, eq, inArray, max } from "drizzle-orm";
import { db } from "../../app/_layout";
import { endLoneSupersets } from "./supersets";
import { markDataChanged } from "../sync/upload";
import { newId } from "./ids";
import { untimeTemplateRows } from "./timedRowsDb";
import { presetsTable, templateItemsTable, workoutsTable } from "./schema";
import type { RoutineSetup } from "../workout/addSetup";
import type { SelectTemplateItem } from "./types";

/** The change stamps are optional: the trigger and the target hint keep them (see workout/targetHint) */
export type TemplateItemInput = Omit<
  SelectTemplateItem,
  "id" | "targetChangedAt" | "targetHintSeenAt"
> &
  Partial<Pick<SelectTemplateItem, "targetChangedAt" | "targetHintSeenAt">>;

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
    // Only a row that changes section goes back to its own unit: a played (timed) Main row stays
    // timed while it's reordered inside Main
    const before = new Map(
      tx
        .select({ id: templateItemsTable.id, section: templateItemsTable.section })
        .from(templateItemsTable)
        .where(
          inArray(
            templateItemsTable.id,
            changes.map(c => c.id)
          )
        )
        .all()
        .map(r => [r.id, r.section])
    );
    for (const { id, ...rest } of changes) {
      tx.update(templateItemsTable).set(rest).where(eq(templateItemsTable.id, id)).run();
    }
    untimeTemplateRows(
      tx,
      changes.filter(c => before.get(c.id) !== c.section).map(c => c.id)
    );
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

/** Adds many rows at once (a copy); returns their new ids. */
export const insertTemplateItems = (rows: TemplateItemInput[]) => {
  if (!rows.length) return [];
  const ids = rows.map(() => newId());
  db.transaction(tx => {
    rows.forEach((row, i) =>
      tx
        .insert(templateItemsTable)
        .values({ ...row, id: ids[i] })
        .run()
    );
    untimeTemplateRows(tx, ids);
  });
  markDataChanged();
  return ids;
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

/** The exercise's rows in every routine that isn't archived, with when each routine was last trained. */
export const loadRoutineSetups = (exerciseId: string): RoutineSetup[] => {
  const rows = db
    .select({
      presetId: templateItemsTable.presetId,
      section: templateItemsTable.section,
      sets: templateItemsTable.sets,
      targetMin: templateItemsTable.targetMin,
      targetMax: templateItemsTable.targetMax,
      restSec: templateItemsTable.restSec,
      loadKg: templateItemsTable.loadKg,
      setLoadsKg: templateItemsTable.setLoadsKg,
      bands: templateItemsTable.bands,
    })
    .from(templateItemsTable)
    .innerJoin(presetsTable, eq(presetsTable.id, templateItemsTable.presetId))
    .where(and(eq(templateItemsTable.exerciseId, exerciseId), eq(presetsTable.archived, false)))
    .orderBy(asc(templateItemsTable.position))
    .all();
  if (!rows.length) return [];
  const trained = new Map(
    db
      .select({ presetId: workoutsTable.presetId, at: max(workoutsTable.startedAt) })
      .from(workoutsTable)
      .where(
        and(
          eq(workoutsTable.status, "finished"),
          inArray(workoutsTable.presetId, [...new Set(rows.map(r => r.presetId))])
        )
      )
      .groupBy(workoutsTable.presetId)
      .all()
      .map(r => [r.presetId, r.at])
  );
  return rows.map(r => ({ ...r, trainedAt: trained.get(r.presetId) ?? null }));
};
