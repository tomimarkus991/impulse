/**
 * Send workouts (spec 2026-12-05): a shared workout is a frozen copy of one preset plus what it
 * needs to stand alone on another phone. Building, parsing and planning an import are pure; the
 * API stores the package and db/shares writes a plan.
 */
import { BackupError, parseExercise } from "../backup/backup";
import type {
  SelectEquipment,
  SelectExercise,
  SelectPreset,
  SelectTemplateItem,
} from "../db/types";
import { parseSetBands } from "../workout/setBands";

export const SHARE_APP = "impulse-share";
export const SHARE_VERSION = 1;

/** A band the items use, described so the receiver can match it to one of their own. */
export type ShareBand = Pick<
  SelectEquipment,
  "strength" | "name" | "brand" | "color" | "assistKg" | "assistKgMax"
> & { ref: string };

/** The sender's exercise row, without the photo and video that stay on their phone. */
export type ShareExercise = Omit<SelectExercise, "image" | "video">;

export type ShareItem = Pick<
  SelectTemplateItem,
  | "exerciseId"
  | "section"
  | "supersetGroup"
  | "sets"
  | "targetMin"
  | "targetMax"
  | "restSec"
  | "note"
  | "loadKg"
  | "setLoadsKg"
  | "timed"
> & {
  /** Each set's band refs (see workout/setBands), or null to use last time's */
  bands: string[][] | null;
};

export type SharePackage = {
  app: typeof SHARE_APP;
  version: typeof SHARE_VERSION;
  /** emoji is optional: packages sent before presets had one leave it out */
  preset: Pick<SelectPreset, "title" | "color"> & { emoji?: string | null };
  items: ShareItem[];
  exercises: ShareExercise[];
  bands: ShareBand[];
  /** The sender's display name; the API fills it in from their account */
  sender: string | null;
};

export class ShareError extends Error {}

const fail = (message: string): never => {
  throw new ShareError(message);
};

export const buildShareSnapshot = (
  preset: SelectPreset,
  items: SelectTemplateItem[],
  exercises: SelectExercise[],
  equipment: SelectEquipment[]
): SharePackage => {
  const sorted = [...items].sort((a, b) => a.position - b.position);
  const bands: ShareBand[] = [];
  const refs = new Map<string, string>();

  const refFor = (id: string) => {
    const known = refs.get(id);
    if (known) return known;
    const found = equipment.find(e => e.id === id);
    if (!found) return null;
    const ref = `b${bands.length + 1}`;
    const { strength, name, brand, color, assistKg, assistKgMax } = found;
    bands.push({ ref, strength, name, brand, color, assistKg, assistKgMax });
    refs.set(id, ref);
    return ref;
  };

  const used = new Set(sorted.map(i => i.exerciseId));

  return {
    app: SHARE_APP,
    version: SHARE_VERSION,
    preset: { title: preset.title, color: preset.color, emoji: preset.emoji },
    items: sorted.map(i => ({
      exerciseId: i.exerciseId,
      section: i.section,
      supersetGroup: i.supersetGroup,
      sets: i.sets,
      targetMin: i.targetMin,
      targetMax: i.targetMax,
      restSec: i.restSec,
      note: i.note,
      loadKg: i.loadKg,
      setLoadsKg: i.setLoadsKg,
      timed: i.timed,
      bands:
        parseSetBands(i.bands)?.map(set =>
          set.map(refFor).filter((ref): ref is string => ref !== null)
        ) ?? null,
    })),
    exercises: exercises
      .filter(e => used.has(e.id))
      .map(({ image: _image, video: _video, ...rest }) => rest),
    bands,
    sender: null,
  };
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const str = (value: unknown) => (typeof value === "string" ? value : null);
const num = (value: unknown) => (typeof value === "number" ? value : null);

const parseBand = (value: unknown, i: number): ShareBand => {
  if (!isRecord(value)) return fail(`Band ${i + 1} is not an object`);
  const { ref, strength, name, color } = value;
  if (typeof ref !== "string") return fail(`Band ${i + 1} has no ref`);
  if (typeof strength !== "string") return fail(`Band ${i + 1} has no strength`);
  if (typeof name !== "string") return fail(`Band ${i + 1} has no name`);
  if (typeof color !== "string") return fail(`Band ${i + 1} has no colour`);
  return {
    ref,
    strength,
    name,
    color,
    brand: str(value.brand),
    assistKg: num(value.assistKg),
    assistKgMax: num(value.assistKgMax),
  };
};

const parseBandLists = (value: unknown, i: number, refs: Set<string>): string[][] | null => {
  if (value === null || value === undefined) return null;
  if (!Array.isArray(value)) return fail(`Exercise row ${i + 1} has unreadable bands`);
  return value.map(set => {
    if (!Array.isArray(set)) return fail(`Exercise row ${i + 1} has unreadable bands`);
    return set.map(ref => {
      if (typeof ref !== "string" || !refs.has(ref))
        return fail(`Exercise row ${i + 1} uses a band that isn't described`);
      return ref;
    });
  });
};

const parseItem = (
  value: unknown,
  i: number,
  exerciseIds: Set<string>,
  refs: Set<string>
): ShareItem => {
  if (!isRecord(value)) return fail(`Exercise row ${i + 1} is not an object`);
  const { exerciseId, sets } = value;
  if (typeof exerciseId !== "string") return fail(`Exercise row ${i + 1} has no exercise`);
  if (!exerciseIds.has(exerciseId)) return fail(`Exercise row ${i + 1} has an unknown exercise`);
  if (typeof sets !== "number") return fail(`Exercise row ${i + 1} has no sets`);
  return {
    exerciseId,
    section: str(value.section) ?? "main",
    supersetGroup: str(value.supersetGroup),
    sets,
    targetMin: num(value.targetMin),
    targetMax: num(value.targetMax),
    restSec: num(value.restSec),
    note: str(value.note),
    loadKg: num(value.loadKg),
    setLoadsKg: str(value.setLoadsKg),
    timed: value.timed === true,
    bands: parseBandLists(value.bands, i, refs),
  };
};

const list = (data: Record<string, unknown>, key: string): unknown[] => {
  const value = data[key];
  return Array.isArray(value) ? value : fail(`The shared workout is missing ${key}`);
};

/** Parses and validates a shared workout. Throws ShareError when it can't be added. */
export const parseSharePackage = (text: string): SharePackage => {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return fail("The shared workout isn't valid JSON");
  }

  if (!isRecord(data) || data.app !== SHARE_APP) return fail("This isn't an Impulse workout");
  if (data.version !== SHARE_VERSION)
    return fail("This workout needs a newer Impulse. Update the app and try again");

  const { preset } = data;
  if (!isRecord(preset) || typeof preset.title !== "string")
    return fail("The shared workout has no title");
  if (typeof preset.color !== "string") return fail("The shared workout has no colour");

  let exercises: SelectExercise[];
  try {
    exercises = list(data, "exercises").map(parseExercise);
  } catch (error) {
    if (error instanceof BackupError) return fail(error.message);
    throw error;
  }
  const bands = list(data, "bands").map(parseBand);
  const exerciseIds = new Set(exercises.map(e => e.id));
  const refs = new Set(bands.map(b => b.ref));

  return {
    app: SHARE_APP,
    version: SHARE_VERSION,
    preset: { title: preset.title, color: preset.color, emoji: str(preset.emoji) || null },
    items: list(data, "items").map((item, i) => parseItem(item, i, exerciseIds, refs)),
    exercises: exercises.map(({ image: _image, video: _video, ...rest }) => rest),
    bands,
    sender: str(data.sender),
  };
};

export type ShareImportPlan = {
  preset: SelectPreset;
  templateItems: SelectTemplateItem[];
  /** Exercises the receiver doesn't have yet: added to their library with the sender's ids */
  newExercises: SelectExercise[];
  /** Bands the receiver has no band of the same strength for; those sets plan no band */
  unmatchedBands: ShareBand[];
};

/** Decides every row the receiver's database needs to add a shared workout. Writes nothing. */
export const planShareImport = (
  pkg: SharePackage,
  receiver: { exercises: SelectExercise[]; equipment: SelectEquipment[]; presetIds: number[] },
  newId: () => string
): ShareImportPlan => {
  const presetId = Math.max(0, ...receiver.presetIds) + 1;

  // Seeded library ids are the same on every install, and a custom exercise received earlier
  // kept the sender's id, so an id the receiver has is the same exercise: theirs, with their edits
  const have = new Set(receiver.exercises.map(e => e.id));
  const used = new Set(pkg.items.map(i => i.exerciseId));
  const newExercises = pkg.exercises
    .filter(e => used.has(e.id) && !have.has(e.id))
    .map(e => ({ ...e, image: null, video: null, archived: false }));

  const ownBands = receiver.equipment
    .filter(e => !e.archived)
    .sort((a, b) => a.position - b.position);
  const bandFor = new Map<string, string | null>(
    pkg.bands.map(b => [b.ref, ownBands.find(own => own.strength === b.strength)?.id ?? null])
  );
  const unmatched = new Set<string>();

  const mapBands = (lists: string[][] | null) => {
    if (!lists) return null;
    const mapped = lists.map(set =>
      set.flatMap(ref => {
        const id = bandFor.get(ref);
        if (!id) unmatched.add(ref);
        return id ? [id] : [];
      })
    );
    return mapped.some(set => set.length) ? JSON.stringify(mapped) : null;
  };

  const templateItems = pkg.items.map((item, position): SelectTemplateItem => ({
    ...item,
    id: newId(),
    presetId,
    position,
    bands: mapBands(item.bands),
    targetChangedAt: null,
    targetHintSeenAt: null,
    stepSeenAt: null,
    groupId: null,
    groupItemId: null,
  }));

  return {
    preset: {
      id: presetId,
      title: pkg.preset.title,
      color: pkg.preset.color,
      emoji: pkg.preset.emoji ?? null,
      locked: false,
      pinned: false,
      position: 0,
      archived: false,
    },
    templateItems,
    newExercises,
    unmatchedBands: pkg.bands.filter(b => unmatched.has(b.ref)),
  };
};
