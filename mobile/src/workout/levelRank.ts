import { libraryInfo, type LibraryInfo } from "../db/seed/library";

/** How much the user has trained, from the first-launch steps or Settings */
export type Level = "new" | "some" | "advanced";
export const LEVELS: Level[] = ["new", "some", "advanced"];

type Tag = NonNullable<LibraryInfo["level"]>;
const RANK: Record<Tag, number> = {
  beginner: 0,
  intermediate: 1,
  advanced: 2,
  expert: 3,
  elite: 4,
};
/** The tags that fit each level. The library's tags are rough (Push-up is intermediate), so the bands overlap */
const BAND: Record<Level, [number, number]> = { new: [0, 1], some: [1, 2], advanced: [2, 4] };

/**
 * How far an exercise's library tag is from the user's level: 0 inside the level's band, else the
 * steps outside it. It only reorders suggestions, never hides one. No level, no tag (the user's own
 * exercises) and a weighted exercise count as 0: a weighted lift's tag says how hard the movement is
 * to learn, while the kg is what makes it harder.
 */
export const levelDistance = (
  level: Level | null | undefined,
  tag: LibraryInfo["level"],
  loadStyle: string
) => {
  if (!level || !tag || loadStyle === "external") return 0;
  const r = RANK[tag];
  const [lo, hi] = BAND[level];
  return r < lo ? lo - r : r > hi ? r - hi : 0;
};

/** levelDistance with the exercise's tag read from the library. */
export const exerciseLevelDistance = (
  level: Level | null | undefined,
  e: { id: string; loadStyle: string }
) => levelDistance(level, libraryInfo(e.id)?.level ?? null, e.loadStyle);
