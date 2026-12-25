import { colors } from "../config";
import {
  findMobilityPreset,
  mobilityRows,
  mobilityTitle,
  type MobilityRoutine,
} from "../workout/mobilityRoutines";
import { loadExercises } from "./exercises";
import { createPreset, loadPresets } from "./presets";
import { insertTemplateItems } from "./templates";

/** Mobility routines are green in the calendar */
export const MOBILITY_COLOR = colors.events.roheline;

/**
 * The routine a mobility routine plays from: the one an earlier Play made, else a new one (not
 * pinned, so the six don't crowd the add sheet) with the drills as timed Main rows.
 */
export const ensureMobilityPreset = async (routine: MobilityRoutine) => {
  const presets = await loadPresets();
  const existing = findMobilityPreset(presets, routine);
  if (existing) return existing;
  const exercises = new Map((await loadExercises()).map(e => [e.id, e]));
  const preset = await createPreset(presets, {
    title: mobilityTitle(routine),
    color: MOBILITY_COLOR,
    pin: false,
  });
  await insertTemplateItems(mobilityRows(routine, preset.id, id => exercises.get(id)));
  return preset;
};
