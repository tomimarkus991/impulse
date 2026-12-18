import { loadEventRows, loadFinishedWorkouts } from "../db/achievements";
import {
  cachedEquipment,
  cachedExercises,
  cachedIllness,
  cachedProgressSets,
  cachedPausedDays,
} from "../db/historyCache";
import { loadGoals } from "../db/goals";
import { loadGuardrailPain } from "../db/guardrails";
import { loadPresets } from "../db/presets";
import { buildCatalogue } from "./catalogue";
import { evaluate } from "./evaluate";
import { goalBadges } from "./goals";
import { plannedDays } from "./weeks";

/** Loads every input and evaluates the badges. Sets, exercises and bands come back for the pages. */
export const loadAchievements = async (now = new Date()) => {
  const [sets, exercises, equipment, workouts, events, presets, illness, goals, away, pain] =
    await Promise.all([
      cachedProgressSets(),
      cachedExercises(),
      cachedEquipment(),
      loadFinishedWorkouts(),
      loadEventRows(),
      loadPresets(),
      cachedIllness(),
      loadGoals(),
      cachedPausedDays(),
      loadGuardrailPain(),
    ]);
  const bands = new Map(
    equipment.map(b => [
      b.id,
      { id: b.id, name: b.name, assistKg: b.assistKg, strength: b.strength },
    ])
  );
  const planned = plannedDays(events, presets);
  const states = evaluate({
    badges: [...buildCatalogue(exercises), ...goalBadges(goals, exercises)],
    sets,
    bands,
    exercises,
    workouts,
    planned,
    illness: illness.filter(o => o.status === "sick" || o.status === "injured"),
    away,
    pain,
    now,
  });
  return { states, sets, exercises, bands };
};

export type Achievements = Awaited<ReturnType<typeof loadAchievements>>;
