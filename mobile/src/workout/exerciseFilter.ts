import { isPersonal, isWarmup, type LibraryInfo } from "../db/seed/library";
import type {
  Area,
  ExerciseKind,
  GlutePart,
  LoadStyle,
  Muscle,
  Pattern,
  SelectExercise,
} from "../db/types";

export const EQUIPMENT = [
  "bodyweight",
  "bands",
  "dumbbell",
  "kettlebell",
  "barbell",
  "cable",
  "machine",
  "other",
] as const;
export type Equipment = (typeof EQUIPMENT)[number];

export const LEVELS = ["beginner", "intermediate", "advanced", "expert", "elite"] as const;
export type Level = (typeof LEVELS)[number];

/** The library's equipment names, grouped into the filter's few choices. */
export const equipmentGroup = (equipment: string | null): Equipment | null => {
  // An exercise edited in the app stores the group itself
  if ((EQUIPMENT as readonly (string | null)[]).includes(equipment)) return equipment as Equipment;
  switch (equipment) {
    case null:
      return null;
    case "body only":
    case "none":
      return "bodyweight";
    case "bands":
      return "bands";
    case "dumbbell":
      return "dumbbell";
    case "kettlebells":
      return "kettlebell";
    case "barbell":
    case "e-z curl bar":
      return "barbell";
    case "cable":
      return "cable";
    case "machine":
      return "machine";
    default:
      return "other";
  }
};

/**
 * Lists mean "any of these"; an empty list or null means no filter. Different filters combine:
 * an exercise must pass all of them.
 */
export type ExerciseFilter = {
  patterns: Pattern[];
  /** Matches the exercise's main muscles */
  muscles: Muscle[];
  /** With glutes picked, narrows them to exercises that also work one of these parts */
  gluteParts: GlutePart[];
  equipment: Equipment[];
  kind: ExerciseKind | null;
  load: LoadStyle | null;
  level: Level | null;
  /** Hides exercises that stress any of these joints */
  avoid: Area[];
  perSideOnly: boolean;
  /** Only the exercises the user made themselves */
  mineOnly: boolean;
  /** Only the library's warm-up exercises */
  warmupOnly: boolean;
  /** Only the library exercises to film first that have no photo yet; outside production only */
  toFilmOnly: boolean;
  showArchived: boolean;
};

export const NO_FILTER: ExerciseFilter = {
  patterns: [],
  muscles: [],
  gluteParts: [],
  equipment: [],
  kind: null,
  load: null,
  level: null,
  avoid: [],
  perSideOnly: false,
  mineOnly: false,
  warmupOnly: false,
  toFilmOnly: false,
  showArchived: false,
};

/** How many filters are on, for the badge on the filter button. Show archived doesn't narrow. */
export const activeFilterCount = (f: ExerciseFilter) =>
  f.patterns.length +
  f.muscles.length +
  f.gluteParts.length +
  f.equipment.length +
  f.avoid.length +
  [f.kind, f.load, f.level].filter(v => v != null).length +
  (f.perSideOnly ? 1 : 0) +
  (f.mineOnly ? 1 : 0) +
  (f.warmupOnly ? 1 : 0) +
  (f.toFilmOnly ? 1 : 0);

type Lookup = (exercise: SelectExercise) => LibraryInfo | null;
type ToFilm = (exercise: SelectExercise) => boolean;

/**
 * Whether the library wants this exercise filmed first (priority 1) and it has no photo yet: the
 * picker's camera badge and the "To film first" filter. The lookups come in so this stays pure.
 */
export const isToFilm = (
  e: SelectExercise,
  priorityOf: (exerciseId: string) => number | null,
  hasPhoto: (exercise: SelectExercise) => boolean
) => priorityOf(e.id) === 1 && !hasPhoto(e);

// db/exercises has the same parse but loads the database, which this pure module must not
const areasOf = (e: SelectExercise): Area[] => {
  try {
    return JSON.parse(e.areas) as Area[];
  } catch {
    return [];
  }
};

/**
 * Whether the exercise passes every filter except `skip`. Skipping one gives the counts shown
 * on its own options (how many each pattern would show with the other filters kept).
 * Muscles, equipment and level come from `lookup` (db/exerciseInfo): an exercise without them
 * fails those filters. `toFilm` is left out where the filming tools are hidden, which ignores
 * `toFilmOnly`.
 */
export const matchesFilter = (
  e: SelectExercise,
  f: ExerciseFilter,
  lookup: Lookup,
  skip?: keyof ExerciseFilter,
  toFilm?: ToFilm
) => {
  const on = (key: keyof ExerciseFilter) => key !== skip;
  if (!f.showArchived && e.archived) return false;
  if (on("patterns") && f.patterns.length && !f.patterns.includes(e.pattern as Pattern))
    return false;
  if (on("kind") && f.kind && e.kind !== f.kind) return false;
  if (on("load") && f.load && e.loadStyle !== f.load) return false;
  if (on("perSideOnly") && f.perSideOnly && !e.perSide) return false;
  if (on("mineOnly") && f.mineOnly && !isPersonal(e.id)) return false;
  if (on("warmupOnly") && f.warmupOnly && !isWarmup(e.id)) return false;
  if (on("toFilmOnly") && f.toFilmOnly && toFilm && !toFilm(e)) return false;
  if (on("avoid") && f.avoid.length && areasOf(e).some(a => f.avoid.includes(a))) return false;

  const needsLibrary =
    (on("muscles") && f.muscles.length > 0) ||
    (on("equipment") && f.equipment.length > 0) ||
    (on("level") && f.level != null);
  if (!needsLibrary) return true;
  const info = lookup(e);
  if (!info) return false;
  if (on("muscles") && f.muscles.length) {
    const parts = on("gluteParts") && f.muscles.includes("glutes") ? f.gluteParts : [];
    const hit = info.muscles.primary.some(
      m =>
        f.muscles.includes(m) &&
        (m !== "glutes" || !parts.length || info.gluteParts.some(p => parts.includes(p)))
    );
    if (!hit) return false;
  }
  if (on("equipment") && f.equipment.length) {
    const group = equipmentGroup(info.equipment);
    if (!group || !f.equipment.includes(group)) return false;
  }
  if (on("level") && f.level && info.level !== f.level) return false;
  return true;
};

/** How many exercises each option would show, with every other filter kept. */
export const countBy = <K extends string>(
  exercises: SelectExercise[],
  f: ExerciseFilter,
  lookup: Lookup,
  skip: keyof ExerciseFilter,
  keyOf: (e: SelectExercise, info: LibraryInfo | null) => K | K[] | null,
  toFilm?: ToFilm
) => {
  const counts = new Map<K, number>();
  for (const e of exercises) {
    if (!matchesFilter(e, f, lookup, skip, toFilm)) continue;
    const keys = keyOf(e, lookup(e));
    for (const k of Array.isArray(keys) ? keys : keys == null ? [] : [keys])
      counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return counts;
};
