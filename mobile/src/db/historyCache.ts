import { cachedUntilChange } from "./dataVersion";
import { loadEquipment } from "./equipment";
import { loadExercises } from "./exercises";
import { loadPausedDays } from "./events";
import {
  loadFirstWorkoutAt,
  loadIllness,
  loadProgressSets,
  loadTimerCredits,
  loadWorkoutDays,
} from "./progressHistory";
import { loadEventDays, loadPlannedSessions } from "./plannedSessions";
import { loadSuggestionRoutines } from "./weekSuggestions";

/**
 * The history the Progress tab's hooks (progress, guardrails, achievements) share: read once after
 * each data change, not by each hook on every visit. Callers must not mutate what they get.
 */
export const cachedProgressSets = cachedUntilChange(loadProgressSets);
export const cachedExercises = cachedUntilChange(loadExercises);
export const cachedEquipment = cachedUntilChange(loadEquipment);
export const cachedIllness = cachedUntilChange(loadIllness);
export const cachedFirstWorkoutAt = cachedUntilChange(loadFirstWorkoutAt);
export const cachedWorkoutDays = cachedUntilChange(loadWorkoutDays);
export const cachedTimerCredits = cachedUntilChange(loadTimerCredits);
export const cachedPausedDays = cachedUntilChange(loadPausedDays);
export const cachedSuggestionRoutines = cachedUntilChange(loadSuggestionRoutines);
export const cachedPlannedSessions = cachedUntilChange(loadPlannedSessions);
export const cachedEventDays = cachedUntilChange(loadEventDays);
