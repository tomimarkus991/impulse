import { LEVELS, type Level } from "../workout/exerciseFilter";

export { LEVELS, type Level };

/** Spec 1: the badge levels are the exercise filter's levels. */
export const LEVEL_NAME: Record<Level, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
  expert: "Expert",
  elite: "Elite",
};

export const levelRank = (level: Level) => LEVELS.indexOf(level);

const isLevel = (s: string | null | undefined): s is Level =>
  (LEVELS as readonly (string | null | undefined)[]).includes(s);

/** An exercise's level; one with none counts as Beginner (spec 2.1). */
export const levelOf = (level: string | null | undefined): Level =>
  isLevel(level) ? level : "beginner";

/** The 10 old tiers that goals and backups may still hold (spec 6). */
const OLD_TIER: Record<string, Level> = {
  chalk: "beginner",
  grip: "beginner",
  iron: "intermediate",
  holo: "intermediate",
  steel: "advanced",
  foil: "advanced",
  mural: "expert",
  living_mural: "expert",
  gold: "expert",
  prism: "elite",
};

/** A goal's stored `tier` column: a level, an old tier, or anything else (Intermediate). */
export const levelFromStored = (stored: string): Level =>
  isLevel(stored) ? stored : (OLD_TIER[stored] ?? "intermediate");

/** 1 → "1st", 12 → "12th", 22 → "22nd". */
export const ordinal = (n: number) => {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const suffix = teen
    ? "th"
    : (({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th");
  return `${n}${suffix}`;
};
