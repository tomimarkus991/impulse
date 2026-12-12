import type { ProgressSet } from "../workout/progress/types";
import type { SegmentDraft } from "../workout/types";
import type { Badge, BadgeState } from "./types";

/** One exercise card's logged sets, as the set pop needs them. */
export type CardSets = {
  workoutId: string;
  exerciseId: string;
  section: string;
  sets: { id: string; warmup: boolean; skipped: boolean; segments: SegmentDraft[] }[];
};

/**
 * A card's working sets as Progress sets, timestamped `at`. Progress's history only has finished
 * workouts, so the active workout's sets are added this way. Warm-ups never count (as in Progress).
 */
export const sessionSets = (card: CardSets, at: string): ProgressSet[] =>
  card.section === "warmup"
    ? []
    : card.sets
        .filter(s => !s.warmup && !s.skipped)
        .map(s => ({
          setId: s.id,
          workoutId: card.workoutId,
          exerciseId: card.exerciseId,
          startedAt: at,
          source: "app",
          segments: s.segments,
        }));

/** The badges a set of this exercise can unlock: its skill and its track steps. */
export const badgesOf = (badges: Badge[], exerciseId: string) =>
  badges.filter(
    b =>
      (b.source.type === "skill" || b.source.type === "track") && b.source.exerciseId === exerciseId
  );

/** Spec 2.5: the badges this set unlocked or made Shiny (evaluate's first hit is this set). */
export const unlockedBySet = (states: BadgeState[], setId: string) =>
  states.filter(
    s =>
      !s.badge.quiet &&
      s.unlockedAt != null &&
      (s.earnedBy?.setId === setId || s.shinyBy?.setId === setId)
  );

/** The pill's icon and words: a trophy, or a star for a Shiny */
export type PopText = { icon: "trophy" | "star"; text: string };

/** "Pull-up +30 kg" with a trophy (a star for a Shiny), "2 achievements"; null for none. */
export const popText = (unlocks: BadgeState[], setId: string): PopText | null => {
  if (!unlocks.length) return null;
  if (unlocks.length > 1) return { icon: "trophy", text: `${unlocks.length} achievements` };
  const [s] = unlocks;
  const shiny = s.shinyBy?.setId === setId && s.earnedBy?.setId !== setId;
  return { icon: shiny ? "star" : "trophy", text: s.badge.name };
};
