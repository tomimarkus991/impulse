type RestItem = {
  id: string;
  position: number;
  section: string;
  supersetGroup: string | null;
  restSec: number | null;
  status?: string;
  /** Rows on the card (planned + extra); members without a row in a round sit it out */
  rows?: number;
};

export type AfterConfirm =
  | { kind: "timer"; seconds: number }
  | { kind: "next"; workoutExerciseId: string }
  | { kind: "none" };

/**
 * What confirming row `round` of `id` triggers: rest, the next superset member, or nothing.
 * A superset rests only after the last member that still has a row in this round, using the
 * group's last member's rest (where the template keeps it).
 */
export const afterConfirm = (exercises: RestItem[], id: string, round = 0): AfterConfirm => {
  const current = exercises.find(e => e.id === id);
  // Warm-ups have no rest; one saved before that rule may still carry a rest
  if (!current || current.section === "warmup") return { kind: "none" };

  let rest = current.restSec;
  if (current.supersetGroup) {
    const group = exercises
      .filter(e => e.supersetGroup === current.supersetGroup && e.section === current.section)
      .sort((a, b) => a.position - b.position);
    const index = group.findIndex(e => e.id === id);
    const next = group
      .slice(index + 1)
      .find(e => e.status !== "skipped" && (e.rows ?? Infinity) > round);
    if (next) return { kind: "next", workoutExerciseId: next.id };
    // The template keeps the group's rest on its last member, even when that one is skipped
    rest = group.at(-1)?.restSec ?? current.restSec;
  }
  return rest ? { kind: "timer", seconds: rest } : { kind: "none" };
};

export const remainingSec = (endsAt: string, now: Date) =>
  Math.max(0, Math.ceil((Date.parse(endsAt) - now.getTime()) / 1000));

/** Moves the end by `seconds` (negative shortens); never earlier than now. */
export const extendEndsAt = (endsAt: string, now: Date, seconds: number) => {
  const from = Math.max(Date.parse(endsAt), now.getTime());
  return new Date(Math.max(now.getTime(), from + seconds * 1000)).toISOString();
};
