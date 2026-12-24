/**
 * "Another" on a sore spot's drill: the next gentle drill for the same spot. The spot's own drills
 * (spotWarmups.ts) come first, then the library's mobility exercises that mainly work the spot and
 * need no equipment, by name. Drills already in the workout and ones skipped here are passed over.
 */
import type { WarmupDrill } from "./readyWarmups";
import type { SpotWarmup } from "./spotWarmups";

/** What a library exercise needs to be weighed as a drill */
export type DrillCandidate = {
  id: string;
  name: string;
  kind: string;
  pattern: string;
  archived?: boolean;
  /** Primary muscles */
  primary: string[];
  areas: string[];
  equipment: string | null;
};

const NO_GEAR = new Set<string | null>([null, "", "none", "body only", "bodyweight"]);
/** Tagged mobility for the spot but not gentle on a sore one: Head Bridge, Plow */
const NOT_GENTLE = new Set([
  "04298257-ec46-4fb2-a06c-9ed1aa7f05a5",
  "a4c233dd-583a-49c7-b5b1-54ca85eb5b71",
]);
/** A library drill's target: seconds for a hold, reps for reps (each side when per side) */
const DEFAULT_TARGET: Record<string, number> = { time: 30, reps: 8 };

const parts = (spot: SpotWarmup, kind: "muscle" | "joint") =>
  spot.spots.filter(s => s.startsWith(`${kind}:`)).map(s => s.slice(kind.length + 1));

/** Every drill "Another" can go through for a spot, in order */
export const drillPool = (spot: SpotWarmup, library: DrillCandidate[]): WarmupDrill[] => {
  const ids = new Set(library.map(e => e.id));
  const own = spot.drills.filter(d => ids.has(d.exerciseId));
  const taken = new Set(own.map(d => d.exerciseId));
  const muscles = parts(spot, "muscle");
  const joints = parts(spot, "joint");
  const fits = (e: DrillCandidate) =>
    muscles.length
      ? e.primary.some(m => muscles.includes(m))
      : e.areas.length === 1 && joints.includes(e.areas[0]);
  const more = library
    .filter(
      e =>
        !taken.has(e.id) &&
        !NOT_GENTLE.has(e.id) &&
        !e.archived &&
        e.pattern === "mobility" &&
        DEFAULT_TARGET[e.kind] != null &&
        NO_GEAR.has(e.equipment) &&
        fits(e)
    )
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(e => ({ exerciseId: e.id, target: DEFAULT_TARGET[e.kind] }));
  return [...own, ...more];
};

export type SpotPool = { spot: SpotWarmup; drills: WarmupDrill[] };

/** The sore spot whose pool has this exercise: its card gets "Another" */
export const poolOf = (exerciseId: string, pools: SpotPool[]) =>
  pools.find(p => p.drills.some(d => d.exerciseId === exerciseId));

/** The next drill to swap to, or null when none is left */
export const nextDrill = (
  pool: WarmupDrill[],
  have: Iterable<string>,
  skipped: Iterable<string>
): WarmupDrill | null => {
  const out = new Set([...have, ...skipped]);
  return pool.find(d => !out.has(d.exerciseId)) ?? null;
};
