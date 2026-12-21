import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import { nextGroupLetter } from "../workout/templateLayout";
import { newId } from "./ids";
import { endLoneSupersets } from "./supersets";
import {
  exerciseGroupItemTable,
  exerciseGroupTable,
  exercisesTable,
  presetsTable,
  templateItemsTable,
} from "./schema";
import type {
  Section,
  SelectExerciseGroup,
  SelectExerciseGroupItem,
  SelectTemplateItem,
} from "./types";

/**
 * Exercise groups (spec 20): a group owns its rows, and every routine that has it holds a synced
 * copy (template_item rows with its groupId, next to each other in the group's order). Every write
 * to a group rewrites that copy in each routine, in one transaction. The copy keeps its place in
 * the routine, and each row keeps its own kg and bands, matched by groupItemId. Workouts copy
 * routine rows at start, so they need nothing from here.
 */

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** A group's exercise as the Groups screen edits it. `id` keeps an existing one; omit it for new. */
export type GroupItemInput = {
  id?: string;
  exerciseId: string;
  sets: number;
  targetMin: number | null;
  targetMax: number | null;
  restSec: number | null;
  note: string | null;
  supersetGroup: string | null;
  timed: boolean;
};

/** The planning fields of a row: a group row's come from its group, the same in every routine. */
export type GroupItemPatch = Partial<Omit<GroupItemInput, "id">>;

const PLANNING = [
  "exerciseId",
  "sets",
  "targetMin",
  "targetMax",
  "restSec",
  "note",
  "supersetGroup",
  "timed",
] as const;

/** Splits a routine row's changes into the group's planning fields and the row's own (kg, bands…) */
const splitChanges = <T extends Record<string, unknown>>(changes: T) => {
  const planning: GroupItemPatch = {};
  const own: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(changes)) {
    if ((PLANNING as readonly string[]).includes(key))
      (planning as Record<string, unknown>)[key] = value;
    else own[key] = value;
  }
  return { planning, own };
};

const loadGroupTx = (tx: Tx, groupId: string) =>
  tx.select().from(exerciseGroupTable).where(eq(exerciseGroupTable.id, groupId)).get();

const loadItemsTx = (tx: Tx, groupId: string) =>
  tx
    .select()
    .from(exerciseGroupItemTable)
    .where(eq(exerciseGroupItemTable.groupId, groupId))
    .orderBy(asc(exerciseGroupItemTable.position))
    .all();

/** Every routine with a copy of the group, archived ones included (their copy stays in step) */
const presetsWithTx = (tx: Tx, groupId: string) => [
  ...new Set(
    tx
      .select({ presetId: templateItemsTable.presetId })
      .from(templateItemsTable)
      .where(eq(templateItemsTable.groupId, groupId))
      .all()
      .map(r => r.presetId)
  ),
];

/** Renumbers a section's rows 0..n-1 in the given order, writing only the ones that changed. */
const writePositions = (tx: Tx, rows: { id: string; position: number }[]) =>
  rows.forEach((row, position) => {
    if (row.position !== position)
      tx.update(templateItemsTable)
        .set({ position })
        .where(eq(templateItemsTable.id, row.id))
        .run();
  });

/**
 * The routine's own rows (in no group) of the group's exercises in `section`, per group row: the
 * first free one of the same exercise, so a group with an exercise twice takes two rows.
 */
const matchOwnRows = (
  rows: SelectTemplateItem[],
  items: SelectExerciseGroupItem[],
  section: string
) => {
  const out = new Map<string, SelectTemplateItem>();
  for (const item of items) {
    const taken = new Set(out.values());
    const row = rows.find(
      r => !r.groupId && r.section === section && r.exerciseId === item.exerciseId && !taken.has(r)
    );
    if (row) out.set(item.id, row);
  }
  return out;
};

/**
 * Rewrites one routine's copy of the group to match it. The copy stays where its first row was;
 * a routine without the group gets it at the end of the group's section when `add` is set, as
 * does a copy whose section the group left. Rows of the group's exercises keep their id, kg,
 * bands and hint stamps; rows the group dropped go, new ones come without kg or bands. Added with
 * `adopt`, the group takes in the routine's own rows of its exercises in its section.
 */
const syncPresetTx = (
  tx: Tx,
  group: SelectExerciseGroup,
  items: SelectExerciseGroupItem[],
  presetId: number,
  stamp: string,
  add = false,
  adopt = false
) => {
  const rows = tx
    .select()
    .from(templateItemsTable)
    .where(eq(templateItemsTable.presetId, presetId))
    .orderBy(asc(templateItemsTable.position))
    .all();
  const block = rows.filter(r => r.groupId === group.id);
  if (!block.length && !add) return;
  const section = group.section;
  // Adding with `adopt`: the routine's own rows of the group's exercises in its section become
  // the copy's rows, keeping their kg, bands and stamps, so no exercise shows up twice
  const adopted =
    adopt && !block.length
      ? matchOwnRows(rows, items, section)
      : new Map<string, SelectTemplateItem>();
  const others = rows.filter(r => r.groupId !== group.id && ![...adopted.values()].includes(r));

  // A copy left behind in another section closes its gap there
  const left = block.find(r => r.section !== section);
  if (left)
    writePositions(
      tx,
      others.filter(r => r.section === left.section)
    );

  const around = others.filter(r => r.section === section);
  const first = block.find(r => r.section === section);
  const anchor = first ? around.filter(r => r.position < first.position).length : around.length;

  // Group letters (only ones that join 2+ rows) mapped to letters free in this routine, reusing
  // the copy's own letter when it is still free
  const used = new Set(others.map(r => r.supersetGroup).filter(Boolean) as string[]);
  const letters = new Map<string, string>();
  for (const item of items) {
    const from = item.supersetGroup;
    if (!from || letters.has(from)) continue;
    if (items.filter(i => i.supersetGroup === from).length < 2) continue;
    const had = block.find(r => r.groupItemId === item.id)?.supersetGroup;
    const letter =
      had && !used.has(had)
        ? had
        : nextGroupLetter([...used].map(l => ({ id: l, position: 0, section, supersetGroup: l })));
    used.add(letter);
    letters.set(from, letter);
  }

  const kept = new Set<string>();
  const copy = items.map(item => {
    const row =
      block.find(r => r.groupItemId === item.id && !kept.has(r.id)) ?? adopted.get(item.id);
    if (row) kept.add(row.id);
    return { item, row };
  });
  const dropped = block.filter(r => !kept.has(r.id)).map(r => r.id);
  if (dropped.length)
    tx.delete(templateItemsTable).where(inArray(templateItemsTable.id, dropped)).run();

  const ordered: ({ kind: "own"; row: SelectTemplateItem } | (typeof copy)[number])[] = [
    ...around.slice(0, anchor).map(row => ({ kind: "own" as const, row })),
    ...copy,
    ...around.slice(anchor).map(row => ({ kind: "own" as const, row })),
  ];
  ordered.forEach((entry, position) => {
    if ("kind" in entry) {
      if (entry.row.position !== position)
        tx.update(templateItemsTable)
          .set({ position })
          .where(eq(templateItemsTable.id, entry.row.id))
          .run();
      return;
    }
    const { item, row } = entry;
    const planning = {
      exerciseId: item.exerciseId,
      sets: item.sets,
      targetMin: item.targetMin,
      targetMax: item.targetMax,
      restSec: item.restSec,
      note: item.note,
      supersetGroup: item.supersetGroup ? (letters.get(item.supersetGroup) ?? null) : null,
      timed: item.timed,
      section,
      position,
      groupId: group.id,
      groupItemId: item.id,
    };
    if (!row) {
      tx.insert(templateItemsTable)
        .values({ id: newId(), presetId, ...planning })
        .run();
      return;
    }
    const changed = Object.fromEntries(
      Object.entries(planning).filter(([k, v]) => row[k as keyof SelectTemplateItem] !== v)
    );
    if (!Object.keys(changed).length) return;
    // One stamp for every routine's copy, so no routine's copy reads as newer than another's
    const retarget = "targetMin" in changed || "targetMax" in changed;
    tx.update(templateItemsTable)
      .set({ ...changed, ...(retarget ? { targetChangedAt: stamp } : {}) })
      .where(eq(templateItemsTable.id, row.id))
      .run();
  });
};

/**
 * Rewrites every routine's copy of the group (and `add` routines without one get it, taking in
 * their own rows of its exercises with `adopt`).
 */
const syncGroupTx = (tx: Tx, groupId: string, add: number[] = [], adopt = false) => {
  const group = loadGroupTx(tx, groupId);
  if (!group) return;
  const items = loadItemsTx(tx, groupId);
  const stamp = new Date().toISOString();
  for (const presetId of new Set([...presetsWithTx(tx, groupId), ...add]))
    syncPresetTx(tx, group, items, presetId, stamp, add.includes(presetId), adopt);
  endLoneSupersets(tx);
};

/** Runs a group write and its sync in one transaction, then marks the data changed. */
const write = <T>(run: (tx: Tx) => T): T => {
  const result = db.transaction(run);
  markDataChanged();
  return result;
};

const itemValues = (groupId: string, item: GroupItemInput, position: number) => ({
  id: item.id ?? newId(),
  groupId,
  position,
  exerciseId: item.exerciseId,
  sets: item.sets,
  targetMin: item.targetMin,
  targetMax: item.targetMax,
  restSec: item.restSec,
  note: item.note,
  supersetGroup: item.supersetGroup,
  timed: item.timed,
});

/** Replaces the group's list with `items`, in that order: ones with a known id are kept. */
const saveItemsTx = (tx: Tx, groupId: string, items: GroupItemInput[]) => {
  const existing = new Set(loadItemsTx(tx, groupId).map(i => i.id));
  const values = items.map((item, i) =>
    itemValues(groupId, item.id && existing.has(item.id) ? item : { ...item, id: undefined }, i)
  );
  const keep = new Set(values.map(v => v.id));
  const gone = [...existing].filter(id => !keep.has(id));
  if (gone.length)
    tx.delete(exerciseGroupItemTable).where(inArray(exerciseGroupItemTable.id, gone)).run();
  for (const { id, ...rest } of values)
    tx.insert(exerciseGroupItemTable)
      .values({ id, ...rest })
      .onConflictDoUpdate({ target: exerciseGroupItemTable.id, set: rest })
      .run();
  return values.map(v => v.id);
};

const toInput = (item: SelectExerciseGroupItem): GroupItemInput => ({
  id: item.id,
  exerciseId: item.exerciseId,
  sets: item.sets,
  targetMin: item.targetMin,
  targetMax: item.targetMax,
  restSec: item.restSec,
  note: item.note,
  supersetGroup: item.supersetGroup,
  timed: item.timed,
});

/** Changes one group row's planning fields; the caller syncs. Null when there is no such row. */
const patchItemTx = (tx: Tx, groupItemId: string, patch: GroupItemPatch) => {
  const item = tx
    .select()
    .from(exerciseGroupItemTable)
    .where(eq(exerciseGroupItemTable.id, groupItemId))
    .get();
  if (!item) return null;
  if (Object.keys(patch).length)
    tx.update(exerciseGroupItemTable)
      .set(patch)
      .where(eq(exerciseGroupItemTable.id, groupItemId))
      .run();
  return item.groupId;
};

// ---- Writes for the Groups screen and the routine editor ----

/** A new group, Accessory unless given, with its exercises in order. Returns its id. */
export const createGroup = (
  name: string,
  section: Section = "accessory",
  items: GroupItemInput[] = []
) =>
  write(tx => {
    const id = newId();
    tx.insert(exerciseGroupTable)
      .values({ id, name, section, createdAt: new Date().toISOString() })
      .run();
    saveItemsTx(
      tx,
      id,
      items.map(i => ({ ...i, id: undefined }))
    );
    return id;
  });

/**
 * "Save as group": the selected rows of one routine, in their order, become a group in their
 * section, and the rows themselves its first copy (kg and bands stay), where the first one was.
 * A superset counts only when all its rows are selected. Throws for rows from two routines or
 * sections, or a row already in a group.
 */
export const createGroupFromRows = (name: string, templateItemIds: string[]) =>
  write(tx => {
    const rows = tx
      .select()
      .from(templateItemsTable)
      .where(inArray(templateItemsTable.id, templateItemIds))
      .orderBy(asc(templateItemsTable.position))
      .all();
    if (!rows.length) throw new Error("No rows to group");
    const { presetId, section } = rows[0];
    if (rows.some(r => r.presetId !== presetId || r.section !== section))
      throw new Error("A group's rows come from one routine and one section");
    if (rows.some(r => r.groupId)) throw new Error("A row is already in a group");
    const all = tx
      .select({ supersetGroup: templateItemsTable.supersetGroup })
      .from(templateItemsTable)
      .where(eq(templateItemsTable.presetId, presetId))
      .all();
    const whole = (letter: string | null) =>
      !!letter &&
      all.filter(r => r.supersetGroup === letter).length ===
        rows.filter(r => r.supersetGroup === letter).length;

    const groupId = newId();
    tx.insert(exerciseGroupTable)
      .values({ id: groupId, name, section, createdAt: new Date().toISOString() })
      .run();
    const ids = saveItemsTx(
      tx,
      groupId,
      rows.map(r => ({
        exerciseId: r.exerciseId,
        sets: r.sets,
        targetMin: r.targetMin,
        targetMax: r.targetMax,
        restSec: r.restSec,
        note: r.note,
        supersetGroup: whole(r.supersetGroup) ? r.supersetGroup : null,
        timed: r.timed,
      }))
    );
    rows.forEach((r, i) =>
      tx
        .update(templateItemsTable)
        .set({ groupId, groupItemId: ids[i] })
        .where(eq(templateItemsTable.id, r.id))
        .run()
    );
    syncGroupTx(tx, groupId);
    return groupId;
  });

export const renameGroup = (groupId: string, name: string) =>
  write(tx => {
    tx.update(exerciseGroupTable).set({ name }).where(eq(exerciseGroupTable.id, groupId)).run();
  });

/** Moves the group to another section: each routine's copy goes to the end of it. Warm-up has no rest. */
export const setGroupSection = (groupId: string, section: Section) =>
  write(tx => {
    tx.update(exerciseGroupTable).set({ section }).where(eq(exerciseGroupTable.id, groupId)).run();
    if (section === "warmup")
      tx.update(exerciseGroupItemTable)
        .set({ restSec: null })
        .where(eq(exerciseGroupItemTable.groupId, groupId))
        .run();
    syncGroupTx(tx, groupId);
  });

/** Sets the group's whole list (add, remove, reorder and change in one save). Returns the ids. */
export const saveGroupItems = (groupId: string, items: GroupItemInput[]) =>
  write(tx => {
    const ids = saveItemsTx(tx, groupId, items);
    syncGroupTx(tx, groupId);
    return ids;
  });

/** Adds exercises at the end of the group. Returns their ids. */
export const addGroupItems = (groupId: string, items: Omit<GroupItemInput, "id">[]) =>
  write(tx => {
    const current = loadItemsTx(tx, groupId).map(toInput);
    const ids = saveItemsTx(tx, groupId, [
      ...current,
      ...items.map(i => ({ ...i, id: undefined })),
    ]);
    syncGroupTx(tx, groupId);
    return ids.slice(current.length);
  });

export const removeGroupItem = (groupItemId: string) =>
  write(tx => {
    const item = tx
      .select()
      .from(exerciseGroupItemTable)
      .where(eq(exerciseGroupItemTable.id, groupItemId))
      .get();
    if (!item) return;
    tx.delete(exerciseGroupItemTable).where(eq(exerciseGroupItemTable.id, groupItemId)).run();
    saveItemsTx(tx, item.groupId, loadItemsTx(tx, item.groupId).map(toInput));
    syncGroupTx(tx, item.groupId);
  });

/** Puts the group's rows in this order (ids not listed keep their place after the listed ones). */
export const reorderGroupItems = (groupId: string, orderedIds: string[]) =>
  write(tx => {
    const items = loadItemsTx(tx, groupId);
    const rank = (id: string) => {
      const i = orderedIds.indexOf(id);
      return i === -1 ? orderedIds.length : i;
    };
    const sorted = [...items].sort((a, b) => rank(a.id) - rank(b.id) || a.position - b.position);
    saveItemsTx(tx, groupId, sorted.map(toInput));
    syncGroupTx(tx, groupId);
  });

/** Changes several group rows at once (bulk edit), syncing each group they belong to once. */
export const updateGroupItems = (patches: { id: string; patch: GroupItemPatch }[]) =>
  write(tx => {
    const groups = new Set<string>();
    for (const { id, patch } of patches) {
      const groupId = patchItemTx(tx, id, patch);
      if (groupId) groups.add(groupId);
    }
    for (const groupId of groups) syncGroupTx(tx, groupId);
  });

/** Changes one group row's sets, targets, rest, note, timed, superset letter or exercise. */
export const updateGroupItem = (groupItemId: string, patch: GroupItemPatch) =>
  write(tx => {
    const groupId = patchItemTx(tx, groupItemId, patch);
    if (groupId) syncGroupTx(tx, groupId);
  });

/**
 * Adds the group to each routine that doesn't have it yet, at the end of its section. With
 * `adopt`, a routine's own rows of the group's exercises in that section join the group (see
 * groupOverlaps); without it they stay and the group's rows come in beside them. Returns the
 * routines it was added to.
 */
export const addGroupToRoutines = (
  groupId: string,
  presetIds: number[],
  { adopt = false }: { adopt?: boolean } = {}
) =>
  write(tx => {
    if (!loadGroupTx(tx, groupId) || !loadItemsTx(tx, groupId).length) return [];
    const has = new Set(presetsWithTx(tx, groupId));
    const add = [...new Set(presetIds)].filter(id => !has.has(id));
    syncGroupTx(tx, groupId, add, adopt);
    return add;
  });

/** A routine that already has some of a group's exercises in its section */
export type GroupOverlap = { presetId: number; title: string; exercises: string[] };

/**
 * For the routines the group would be added to (those without it), the exercises they already
 * have in its section: the rows `adopt` would take in. Routines with none are left out, in the
 * order given.
 */
export const groupOverlaps = (groupId: string, presetIds: number[]): GroupOverlap[] =>
  // One read transaction, for the helpers the writes share
  db.transaction(tx => {
    const group = loadGroupTx(tx, groupId);
    if (!group) return [];
    const items = loadItemsTx(tx, groupId);
    const has = new Set(presetsWithTx(tx, groupId));
    const names = new Map(
      tx
        .select({ id: exercisesTable.id, name: exercisesTable.name })
        .from(exercisesTable)
        .all()
        .map(e => [e.id, e.name])
    );
    const titles = new Map(
      tx
        .select({ id: presetsTable.id, title: presetsTable.title })
        .from(presetsTable)
        .all()
        .map(p => [p.id, p.title])
    );
    return [...new Set(presetIds)].flatMap(presetId => {
      if (has.has(presetId)) return [];
      const rows = tx
        .select()
        .from(templateItemsTable)
        .where(eq(templateItemsTable.presetId, presetId))
        .orderBy(asc(templateItemsTable.position))
        .all();
      const ids = [...matchOwnRows(rows, items, group.section).values()].map(r => r.exerciseId);
      const exercises = [...new Set(ids)].map(id => names.get(id) ?? "An exercise");
      return exercises.length
        ? [{ presetId, title: titles.get(presetId) ?? "A routine", exercises }]
        : [];
    });
  });

/** Takes the group's copy out of one routine; the group and the other routines keep it. */
export const removeGroupFromRoutine = (groupId: string, presetId: number) =>
  write(tx => {
    const rows = tx
      .select()
      .from(templateItemsTable)
      .where(eq(templateItemsTable.presetId, presetId))
      .orderBy(asc(templateItemsTable.position))
      .all();
    const block = rows.filter(r => r.groupId === groupId);
    if (!block.length) return;
    tx.delete(templateItemsTable)
      .where(
        inArray(
          templateItemsTable.id,
          block.map(r => r.id)
        )
      )
      .run();
    for (const section of new Set(block.map(r => r.section)))
      writePositions(
        tx,
        rows.filter(r => r.section === section && r.groupId !== groupId)
      );
    endLoneSupersets(tx);
  });

/** Deletes the group: its copies stay in every routine as plain rows. */
export const deleteGroup = (groupId: string) =>
  write(tx => {
    tx.update(templateItemsTable)
      .set({ groupId: null, groupItemId: null })
      .where(eq(templateItemsTable.groupId, groupId))
      .run();
    tx.delete(exerciseGroupItemTable).where(eq(exerciseGroupItemTable.groupId, groupId)).run();
    tx.delete(exerciseGroupTable).where(eq(exerciseGroupTable.id, groupId)).run();
  });

// ---- For other code that writes routine rows ----

/**
 * A change to a routine row's planning fields, in a transaction already open: a group row's go to
 * its group (and on to every routine at the next sync), a plain row's to the row. Returns the
 * group to sync, or null for a plain row (already written).
 */
export const updateRoutineRowTx = (
  tx: Tx,
  templateItemId: string,
  changes: Partial<SelectTemplateItem>
): string | null => {
  const row = tx
    .select({ groupItemId: templateItemsTable.groupItemId })
    .from(templateItemsTable)
    .where(eq(templateItemsTable.id, templateItemId))
    .get();
  if (!row) return null;
  const { planning, own } = row.groupItemId
    ? splitChanges(changes)
    : { planning: {}, own: changes as Record<string, unknown> };
  if (Object.keys(own).length)
    tx.update(templateItemsTable).set(own).where(eq(templateItemsTable.id, templateItemId)).run();
  return row.groupItemId ? patchItemTx(tx, row.groupItemId, planning) : null;
};

/** Syncs each group's copies, after updateRoutineRowTx or a change to a routine's layout. */
export const syncGroupsTx = (tx: Tx, groupIds: Iterable<string | null>) => {
  for (const id of new Set(groupIds)) if (id) syncGroupTx(tx, id);
};

/** The groups with a copy in the routine, so a layout change there can be put right. */
export const groupsInRoutineTx = (tx: Tx, presetId: number) =>
  tx
    .select({ groupId: templateItemsTable.groupId })
    .from(templateItemsTable)
    .where(eq(templateItemsTable.presetId, presetId))
    .all()
    .map(r => r.groupId);

/**
 * A routine row's change from anywhere (routine editor, spec 22's Use): exercise, sets, targets,
 * rest, note, timed and superset letter of a group row change the group in every routine; kg,
 * bands and hint stamps stay on this row. A plain row takes everything.
 */
export const updateRoutineRow = (templateItemId: string, changes: Partial<SelectTemplateItem>) =>
  write(tx => syncGroupsTx(tx, [updateRoutineRowTx(tx, templateItemId, changes)]));

/**
 * For a caller that writes plain rows itself: when the row is a group row, the planning `patch`
 * goes to its group and every routine, and this returns true. False for a plain row (nothing
 * written).
 */
export const updateGroupItemForRow = (templateItemId: string, patch: GroupItemPatch) =>
  write(tx => {
    const row = tx
      .select({ groupItemId: templateItemsTable.groupItemId })
      .from(templateItemsTable)
      .where(eq(templateItemsTable.id, templateItemId))
      .get();
    if (!row?.groupItemId) return false;
    const groupId = patchItemTx(tx, row.groupItemId, patch);
    if (groupId) syncGroupTx(tx, groupId);
    return true;
  });

/** A group's rows everywhere as they are, for an Undo that puts them back. */
export type GroupSnapshot = {
  items: SelectExerciseGroupItem[];
  rows: SelectTemplateItem[];
};

export const snapshotGroupTx = (tx: Tx, groupId: string): GroupSnapshot => ({
  items: loadItemsTx(tx, groupId),
  rows: tx.select().from(templateItemsTable).where(eq(templateItemsTable.groupId, groupId)).all(),
});

/** Puts a group's items and every routine's copy back exactly, stamps included. */
export const restoreGroupSnapshotTx = (tx: Tx, { items, rows }: GroupSnapshot) => {
  for (const { id, ...rest } of items)
    tx.insert(exerciseGroupItemTable)
      .values({ id, ...rest })
      .onConflictDoUpdate({ target: exerciseGroupItemTable.id, set: rest })
      .run();
  for (const { id, ...rest } of rows)
    tx.insert(templateItemsTable)
      .values({ id, ...rest })
      .onConflictDoUpdate({ target: templateItemsTable.id, set: rest })
      .run();
};

/** snapshotGroupTx on its own, taken before a routine editor's group edit for its Undo. */
export const snapshotGroup = (groupId: string) =>
  db.transaction(tx => snapshotGroupTx(tx, groupId));

/** The routine editor's Undo of a group edit: every routine's copy back as it was. */
export const restoreGroupSnapshot = (snapshot: GroupSnapshot) =>
  write(tx => restoreGroupSnapshotTx(tx, snapshot));

// ---- Reads for the Groups screen, the picker and the routine editor ----

export type GroupSummary = {
  id: string;
  name: string;
  section: string;
  /** In the group's order */
  exerciseIds: string[];
  /** Routines that aren't archived with a copy */
  routineCount: number;
};

/** Every group by name, with its exercises and how many routines use it. */
export const loadGroups = (): GroupSummary[] => {
  const groups = db.select().from(exerciseGroupTable).orderBy(asc(exerciseGroupTable.name)).all();
  const items = db
    .select({
      groupId: exerciseGroupItemTable.groupId,
      exerciseId: exerciseGroupItemTable.exerciseId,
    })
    .from(exerciseGroupItemTable)
    .orderBy(asc(exerciseGroupItemTable.position))
    .all();
  const uses = db
    .selectDistinct({ groupId: templateItemsTable.groupId, presetId: templateItemsTable.presetId })
    .from(templateItemsTable)
    .innerJoin(presetsTable, eq(presetsTable.id, templateItemsTable.presetId))
    .where(eq(presetsTable.archived, false))
    .all();
  return groups.map(g => ({
    id: g.id,
    name: g.name,
    section: g.section,
    exerciseIds: items.filter(i => i.groupId === g.id).map(i => i.exerciseId),
    routineCount: uses.filter(u => u.groupId === g.id).length,
  }));
};

export type GroupDetail = {
  group: SelectExerciseGroup;
  items: SelectExerciseGroupItem[];
  /** Routines that aren't archived with a copy, in the routine list's order */
  routines: { id: number; title: string; color: string }[];
};

/** One group with its rows and the routines using it; null when it is gone. */
export const loadGroup = (groupId: string): GroupDetail | null => {
  const group = db
    .select()
    .from(exerciseGroupTable)
    .where(eq(exerciseGroupTable.id, groupId))
    .get();
  if (!group) return null;
  const items = db
    .select()
    .from(exerciseGroupItemTable)
    .where(eq(exerciseGroupItemTable.groupId, groupId))
    .orderBy(asc(exerciseGroupItemTable.position))
    .all();
  const routines = db
    .selectDistinct({ id: presetsTable.id, title: presetsTable.title, color: presetsTable.color })
    .from(templateItemsTable)
    .innerJoin(presetsTable, eq(presetsTable.id, templateItemsTable.presetId))
    .where(and(eq(templateItemsTable.groupId, groupId), eq(presetsTable.archived, false)))
    .orderBy(asc(presetsTable.id))
    .all();
  return { group, items, routines };
};

/**
 * The groups with a copy in the routine: name and how many routines (not archived) share it, for
 * the block header and "Changes Physio in 3 routines".
 */
export const loadRoutineGroups = (presetId: number) => {
  const here = new Set(
    db
      .select({ groupId: templateItemsTable.groupId })
      .from(templateItemsTable)
      .where(eq(templateItemsTable.presetId, presetId))
      .all()
      .map(r => r.groupId)
      .filter(Boolean) as string[]
  );
  return new Map(
    loadGroups()
      .filter(g => here.has(g.id))
      .map(g => [g.id, { name: g.name, section: g.section, routineCount: g.routineCount }])
  );
};
