import { colors } from "../config";
import { getLevel, getPlace } from "../settings/profile";
import { SEED_ORDER } from "../workout/exerciseSuggestions";
import { activeSpots, type GenExercise, type GenInput, type GenRow } from "../workout/generate";
import { parseAreas } from "../workout/guardrails/regions";
import { exerciseInfo } from "./exerciseInfo";
import { loadGuardrailPain } from "./guardrails";
import { cachedExercises, cachedProgressSets } from "./historyCache";
import { archivePreset, createPreset } from "./presets";
import { isPersonal, isWarmup, libraryPriority } from "./seed/library";
import { insertTemplateItems } from "./templates";
import type { ExerciseKind, SelectExercise, SelectPreset } from "./types";
import { startWorkoutNow } from "./workoutSession";

/** A made workout's preset colour: the calendar's blue */
const MADE_COLOR = colors.events.sinine;

const toGen = (e: SelectExercise): GenExercise => {
  const info = exerciseInfo(e);
  return {
    id: e.id,
    name: e.name,
    pattern: e.pattern,
    kind: e.kind as ExerciseKind,
    loadStyle: e.loadStyle,
    image: e.image,
    areas: parseAreas(e.areas),
    muscles: info.muscles,
    equipment: info.equipment,
    level: info.level,
    priority: libraryPriority(e.id),
    library: !isPersonal(e.id),
    order: SEED_ORDER.get(e.id) ?? Infinity,
    warmup: isWarmup(e.id),
    archived: e.archived,
  };
};

/**
 * What the generator reads, without the user's picks: the exercises, the history, the spots to go
 * easy on, the profile's level (exercises nearest it first) and, for a home user, the gear they
 * own. The Progress tab's cached history.
 */
export const loadGeneratorData = async (
  now = new Date()
): Promise<Omit<GenInput, "minutes" | "groups" | "goEasy">> => {
  const [rows, sets, pain] = await Promise.all([
    cachedExercises(),
    cachedProgressSets(),
    loadGuardrailPain(),
  ]);
  const place = getPlace();
  return {
    exercises: rows.map(toGen),
    sets,
    spots: activeSpots(pain, now),
    now,
    level: getLevel(),
    // Only home limits the list: a gym has everything, and "both" can go to one
    gear: place?.place === "home" ? place.gear : null,
  };
};

/** The rows as a routine's Main, in order */
const addRows = (presetId: number, rows: GenRow[]) =>
  insertTemplateItems(
    rows.map((r, position) => ({
      presetId,
      exerciseId: r.id,
      position,
      section: "main",
      supersetGroup: null,
      sets: r.sets,
      targetMin: r.targetMin,
      targetMax: r.targetMax,
      restSec: r.restSec,
      note: null,
      // Last time's kg and bands: null means "as last time" (templateItemsTable)
      loadKg: null,
      setLoadsKg: null,
      bands: null,
      timed: false,
    }))
  );

/** "Save as preset": a routine with the rows, pinned when there's room. Returns it. */
export const saveGeneratedPreset = async (
  presets: SelectPreset[],
  title: string,
  rows: GenRow[]
) => {
  const preset = await createPreset(presets, { title, color: MADE_COLOR });
  addRows(preset.id, rows);
  return preset;
};

/**
 * "Start": a workout needs a routine, so the rows go in one that is archived straight away. It
 * stays out of the preset lists while the workout, its event and history keep pointing at it
 * (archivePreset). `saved` is the preset "Save as preset" made, started as it is. Returns the
 * workout id.
 */
export const startGeneratedWorkout = async (
  presets: SelectPreset[],
  title: string,
  rows: GenRow[],
  saved: SelectPreset | null
) => {
  if (saved) return (await startWorkoutNow(saved, presets)).workoutId;
  const preset = await createPreset(presets, { title, color: MADE_COLOR, pin: false });
  addRows(preset.id, rows);
  await archivePreset(preset.id);
  return (await startWorkoutNow({ ...preset, archived: true }, presets)).workoutId;
};
