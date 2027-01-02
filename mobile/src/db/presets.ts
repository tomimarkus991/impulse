import { eq } from "drizzle-orm";
import { db } from "../../app/_layout";
import {
  canPin,
  isRestPreset,
  movePinned,
  nextPinnedPosition,
  nextPresetId,
  pinUpdates,
  REST_COLOR,
  REST_TITLE,
} from "../utils/presets";
import { markDataChanged } from "../sync/upload";
import { newId } from "./ids";
import { eventsTable, presetsTable, templateItemsTable } from "./schema";
import { SelectPreset } from "./types";

export const loadPresets = () => db.select().from(presetsTable);

/** Creates a preset, pinned when there's room (unless `pin` is false), and returns it. */
export const createPreset = async (
  presets: SelectPreset[],
  {
    title,
    color,
    emoji = null,
    pin = true,
  }: { title: string; color: string; emoji?: string | null; pin?: boolean }
) => {
  const pinned = pin && canPin(presets);

  const [preset] = await db
    .insert(presetsTable)
    .values({
      id: nextPresetId(presets),
      title,
      color,
      emoji,
      pinned,
      position: pinned ? nextPinnedPosition(presets) : 0,
    })
    .returning();

  markDataChanged();
  return preset;
};

/**
 * A copy of a preset and its exercises, named "<title> copy", with the same colour and emoji. Rows keep
 * their group links (a group syncs every routine it is in); hint and change stamps start fresh.
 */
export const duplicatePreset = async (presets: SelectPreset[], source: SelectPreset) => {
  const copy = await createPreset(presets, {
    title: `${source.title} copy`,
    color: source.color,
    emoji: source.emoji,
  });
  const rows = await db
    .select()
    .from(templateItemsTable)
    .where(eq(templateItemsTable.presetId, source.id));
  db.transaction(tx => {
    for (const {
      id: _id,
      targetChangedAt: _t,
      targetHintSeenAt: _h,
      stepSeenAt: _s,
      ...row
    } of rows)
      tx.insert(templateItemsTable)
        .values({ ...row, id: newId(), presetId: copy.id })
        .run();
  });
  markDataChanged();
  return copy;
};

/** A new colour also recolours every calendar event made from the preset, past and future. */
export const updatePreset = async (
  id: number,
  changes: { title?: string; color?: string; emoji?: string | null }
) => {
  await db.update(presetsTable).set(changes).where(eq(presetsTable.id, id));
  if (changes.color) {
    await db.update(eventsTable).set({ color: changes.color }).where(eq(eventsTable.presetId, id));
  }
  markDataChanged();
};

/**
 * Presets are never deleted: archiving hides one from preset lists and the add sheet,
 * while calendar events, workout history and its template keep pointing at it.
 */
export const archivePreset = async (id: number) => {
  await db
    .update(presetsTable)
    .set({ archived: true, pinned: false, position: 0 })
    .where(eq(presetsTable.id, id));
  markDataChanged();
};

/**
 * Every user has Rest: brings it back if an older version let it be archived, or creates it
 * when it's missing. Runs on every start, after the first-run presets are seeded.
 */
export const ensureRestPreset = async () => {
  const presets = await loadPresets();
  const rest = presets.find(isRestPreset);
  if (rest && !rest.archived) return;
  if (rest) {
    await db.update(presetsTable).set({ archived: false }).where(eq(presetsTable.id, rest.id));
  } else {
    await createPreset(presets, { title: REST_TITLE, color: REST_COLOR });
  }
  markDataChanged();
};

/** Pins or unpins a preset. Returns false when pinning is refused because the grid is full. */
export const setPresetPinned = async (presets: SelectPreset[], id: number, pinned: boolean) => {
  if (pinned && !canPin(presets)) return false;

  await db
    .update(presetsTable)
    .set({ pinned, position: pinned ? nextPinnedPosition(presets) : 0 })
    .where(eq(presetsTable.id, id));

  markDataChanged();
  return true;
};

export const movePinnedPreset = async (presets: SelectPreset[], id: number, direction: -1 | 1) => {
  for (const { id: presetId, position } of movePinned(presets, id, direction)) {
    await db.update(presetsTable).set({ position }).where(eq(presetsTable.id, presetId));
  }

  markDataChanged();
};

/** Saves the pins after a drag in All presets (see pinUpdates for the order format). */
export const applyPinOrder = async (
  presets: SelectPreset[],
  order: Parameters<typeof pinUpdates>[1]
) => {
  const updates = pinUpdates(presets, order);
  if (updates.length === 0) return;
  for (const { id, pinned, position } of updates) {
    await db.update(presetsTable).set({ pinned, position }).where(eq(presetsTable.id, id));
  }
  markDataChanged();
};
