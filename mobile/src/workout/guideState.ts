import type { SelectPreset } from "../db/types";
import { isRestPreset } from "../utils/presets";
import { isMobilityPreset } from "./mobilityRoutines";
import { isWarmupName } from "./warmupRoutine";

/** "cards": an empty preset's section guide. "slim": its empty sections' add rows. */
export type GuideState = "cards" | "slim" | null;

/**
 * What the first workout guide shows on a preset page. Not on Rest, a mobility routine or a
 * preset named Warm-up. An empty preset always gets the cards; the slim rows last until the guide
 * is done (piece ②'s firstStart hint was seen).
 */
export const guideState = (
  preset: { title: string } | undefined,
  items: readonly unknown[],
  guideDone: boolean
): GuideState => {
  if (!preset || isRestPreset(preset) || isMobilityPreset(preset) || isWarmupName(preset.title))
    return null;
  if (!items.length) return "cards";
  return guideDone ? null : "slim";
};

/**
 * The Training tab's note: every visible preset other than Rest is still empty. False with no
 * such preset, where the note would point at nothing.
 */
export const allWorkoutsEmpty = (
  presets: Pick<SelectPreset, "id" | "title" | "archived">[],
  counts: ReadonlyMap<number, number>
) => {
  const workouts = presets.filter(p => !p.archived && !isRestPreset(p));
  return workouts.length > 0 && workouts.every(p => !counts.get(p.id));
};
