import { MUSCLES, type Area, type Muscle } from "../db/types";
import type { PainEntry } from "./pain";
import type { PainSpot } from "./setTags";

export const MASSAGE_TYPES = ["deep_tissue", "sports", "relaxing"] as const;
export type MassageType = (typeof MASSAGE_TYPES)[number];
export const MASSAGE_TYPE_LABEL: Record<MassageType, string> = {
  deep_tissue: "Deep tissue",
  sports: "Sports",
  relaxing: "Relaxing",
};

export const INTENSITIES = [1, 2, 3, 4, 5] as const;
/** A new massage starts here: the middle, one tap from either end */
export const DEFAULT_INTENSITY = 3;
/** From this intensity any massage leaves the areas needing a day */
export const HARD_INTENSITY = 4;

/** Whether a massage asks the next day's workout to spare its areas: deep tissue, or 4 and up */
export const massageWarns = (type: string | null, intensity: number | null) =>
  type === "deep_tissue" || (intensity ?? 0) >= HARD_INTENSITY;

/** Quick-area chips in the massage form, top of the body to the bottom; full body last */
export const AREA_GROUPS = [
  "neck",
  "shoulders",
  "upper_back",
  "lower_back",
  "chest",
  "arms",
  "core",
  "glutes",
  "hips",
  "legs",
  "calves",
  "full_body",
] as const;
export type AreaGroup = (typeof AREA_GROUPS)[number];

export const AREA_GROUP_LABEL: Record<AreaGroup, string> = {
  neck: "Neck",
  shoulders: "Shoulders",
  upper_back: "Upper back",
  lower_back: "Lower back",
  chest: "Chest",
  arms: "Arms",
  core: "Core",
  glutes: "Glutes",
  hips: "Hips",
  legs: "Legs",
  calves: "Calves",
  full_body: "Full body",
};

const muscles = (...parts: Muscle[]) => parts.map(part => ({ kind: "muscle" as const, part }));
const joints = (...parts: Area[]) => parts.map(part => ({ kind: "joint" as const, part }));

/** The body picker's spots (db/types MUSCLES, AREAS) each chip picks; full body is every muscle */
const GROUP_PARTS: Record<AreaGroup, Omit<PainSpot, "side">[]> = {
  neck: joints("trapezius_neck"),
  shoulders: muscles("shoulders"),
  upper_back: muscles("lats", "upper_back", "traps"),
  lower_back: muscles("lower_back"),
  chest: muscles("chest"),
  arms: muscles("biceps", "triceps", "forearms"),
  core: muscles("abs", "obliques"),
  glutes: muscles("glutes"),
  hips: muscles("hip_flexors"),
  legs: muscles("quads", "hamstrings", "adductors", "calves", "shins"),
  calves: muscles("calves"),
  full_body: muscles(...MUSCLES),
};

/** A group's spots as the form stores them: both sides (no side), no score */
export const groupSpots = (group: AreaGroup): PainEntry[] =>
  GROUP_PARTS[group].map(p => ({ ...p, side: null, score: 0 }) as PainEntry);

const samePart = (a: { kind: string; part: string }, b: { kind: string; part: string }) =>
  a.kind === b.kind && a.part === b.part;

/** A chip shows picked when every spot of its group is picked, on either side or both */
export const isGroupOn = (spots: PainEntry[], group: AreaGroup) =>
  GROUP_PARTS[group].every(p => spots.some(s => samePart(s, p)));

/**
 * A chip tap: a group that is on takes all its spots off (every side); otherwise its missing
 * spots are added, and the ones already picked keep their side
 */
export const toggleGroup = (spots: PainEntry[], group: AreaGroup): PainEntry[] => {
  const parts = GROUP_PARTS[group];
  if (isGroupOn(spots, group)) return spots.filter(s => !parts.some(p => samePart(s, p)));
  return [...spots, ...groupSpots(group).filter(g => !spots.some(s => samePart(s, g)))];
};
