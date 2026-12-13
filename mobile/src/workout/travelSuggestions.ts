import type { SelectExercise, SelectPreset, SelectTemplateItem } from "../db/types";
import { exerciseInfo } from "../db/exerciseInfo";
import { isRestPreset } from "../utils/presets";
import { equipmentGroup } from "./exerciseFilter";

/** How many suggestions a travel day lists */
export const TRAVEL_SUGGESTIONS = 3;

export type TravelSuggestion =
  | { kind: "preset"; id: number; title: string; color: string }
  | { kind: "exercise"; id: string; title: string };

type Exercise = Pick<
  SelectExercise,
  | "id"
  | "name"
  | "loadStyle"
  | "archived"
  | "muscles"
  | "gluteParts"
  | "equipment"
  | "level"
  | "instructions"
>;

/** Bodyweight load and bodyweight equipment (the exercise's own, else the library's). */
export const needsNoEquipment = (e: Exercise) =>
  e.loadStyle === "bodyweight" && equipmentGroup(exerciseInfo(e).equipment) === "bodyweight";

/**
 * Easy things to do on a trip day: presets whose every exercise needs no equipment (pinned first,
 * then by position), or, when none qualify, bodyweight exercises from the library, by name.
 */
export const travelSuggestions = (
  presets: SelectPreset[],
  items: Pick<SelectTemplateItem, "presetId" | "exerciseId">[],
  exercises: Exercise[]
): TravelSuggestion[] => {
  const byId = new Map(exercises.map(e => [e.id, e]));
  const itemsOf = new Map<number, string[]>();
  for (const i of items)
    itemsOf.set(i.presetId, [...(itemsOf.get(i.presetId) ?? []), i.exerciseId]);

  const fit = presets
    .filter(p => !p.archived && !isRestPreset(p))
    .filter(p => {
      const ids = itemsOf.get(p.id) ?? [];
      return ids.length > 0 && ids.every(id => !!byId.get(id) && needsNoEquipment(byId.get(id)!));
    })
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.position - b.position)
    .slice(0, TRAVEL_SUGGESTIONS)
    .map(p => ({ kind: "preset" as const, id: p.id, title: p.title, color: p.color }));
  if (fit.length) return fit;

  return exercises
    .filter(e => !e.archived && needsNoEquipment(e))
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, TRAVEL_SUGGESTIONS)
    .map(e => ({ kind: "exercise" as const, id: e.id, title: e.name }));
};
