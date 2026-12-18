import { byLevel } from "./grid";
import type { Level } from "./levels";
import type { BadgeState } from "./types";

/** How a new badge is celebrated (spec 4). */
export type Moment = "line" | "card" | "flip" | "reveal";

export const momentOf = (level: Level): Moment =>
  level === "elite"
    ? "reveal"
    : level === "expert"
      ? "flip"
      : level === "advanced"
        ? "card"
        : "line";

/** Made Shiny by this workout, not unlocked by it: "Shiny comeback" (spec 2.5). */
export const shinyHere = (s: BadgeState, workoutId: string) =>
  s.shinyBy?.workoutId === workoutId && s.earnedBy?.workoutId !== workoutId;

/**
 * A workout's unlocks on the finish page: the highest unlock shows as a card, played as its
 * level's moment ("line" is a small still card); everything else is a line, highest level
 * first. A Shiny comeback is always a line.
 */
export const finishCelebration = (unlocks: BadgeState[], workoutId: string) => {
  const sorted = byLevel(unlocks);
  const top = sorted.find(s => !shinyHere(s, workoutId)) ?? null;
  return {
    top,
    moment: top ? momentOf(top.badge.level) : ("line" as Moment),
    rest: sorted.filter(s => s !== top),
  };
};

/**
 * Quiet badges on app open (spec 4). `celebrated` is the saved list, or null before the first
 * save: then every unlocked quiet badge is marked without playing, so old ones don't fire.
 */
export const quietToCelebrate = (
  states: BadgeState[],
  celebrated: string[] | null
): { celebrated: string[]; play: BadgeState | null } => {
  const quiet = states.filter(s => s.badge.quiet && s.unlockedAt != null);
  if (celebrated == null) return { celebrated: quiet.map(s => s.badge.id), play: null };
  const seen = new Set(celebrated);
  const fresh = quiet.filter(s => !seen.has(s.badge.id));
  const top = byLevel(fresh)[0];
  return {
    celebrated: [...celebrated, ...fresh.map(s => s.badge.id)],
    play: top && momentOf(top.badge.level) !== "line" ? top : null,
  };
};
