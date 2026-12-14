import { laddersFor } from "../progressions";
import { HIGH } from "./pain";
import { regionOf } from "./regions";
import type { FixSpot, PainRow } from "./types";

/** The climb's last eased step; the step after it is back at full and ends the fix (spec 2.5) */
export const EASE_SPOT_LAST = 2;

/** An exercise's load % on an eased step: 60% on step 1 (no easier step to swap to), then 80% */
export const easeSpotPct = (step: number) => (step <= 1 ? 0.6 : 0.8);

type Laddered = {
  id: string;
  kind: string;
  archived?: boolean;
  progressions?: string | null;
};

/**
 * The step just below the exercise on its ladders (progressions.ts), of the same kind (reps or
 * holds), as "Change step" would switch to; null at the bottom of a ladder or without one
 */
export const easierStep = <T extends Laddered>(exercise: T, all: T[]): T | null => {
  // laddersFor wants every field present; a missing list falls back to the library's
  const linked = (e: T) => ({
    ...e,
    archived: e.archived ?? false,
    progressions: e.progressions ?? null,
  });
  const byId = new Map(all.map(e => [e.id, e]));
  for (const ladder of laddersFor(linked(exercise), all.map(linked))) {
    const below = ladder.steps
      .slice(0, Math.max(0, ladder.index))
      .reverse()
      .find(s => s.kind === exercise.kind);
    if (below) return byId.get(below.id) ?? null;
  }
  return null;
};

/** Per exercise id with an easier step, that step's id */
export const easierSteps = <T extends Laddered>(ids: string[], all: T[]) => {
  const byId = new Map(all.map(e => [e.id, e]));
  return new Map(
    ids.flatMap(id => {
      const ex = byId.get(id);
      const step = ex ? easierStep(ex, all) : null;
      return step ? [[id, step.id] as const] : [];
    })
  );
};

/**
 * The spot's pain since the last eased workout: its region's pain rows from that workout, or
 * dated after its day (a row of that day with no workout may be from before it)
 */
export const painSince = (
  rows: PainRow[],
  spot: FixSpot,
  since: { workoutId: string | null; date: string }
) =>
  rows.filter(
    r =>
      (r.reason == null || r.reason === "pain") &&
      regionOf(r) === regionOf(spot) &&
      ((since.workoutId != null && r.workoutId === since.workoutId) || r.date > since.date)
  );

/**
 * The step the next workout gets (spec 2.5): any pain on the spot since the last eased workout
 * moves it one back (never below 1); a 6 or more, or a body log still there, ends the climb
 * (null) so the pain warning offers its skip again
 */
export const climbStep = (step: number, since: PainRow[]): number | null => {
  if (since.some(r => r.score >= HIGH || (r.ongoing && r.score > 0))) return null;
  return since.some(r => r.score > 0) ? Math.max(1, step - 1) : step;
};
