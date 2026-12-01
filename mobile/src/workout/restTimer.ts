type RestItem = {
  id: string;
  position: number;
  section: string;
  supersetGroup: string | null;
  restSec: number | null;
};

export type AfterConfirm =
  | { kind: "timer"; seconds: number }
  | { kind: "next"; workoutExerciseId: string }
  | { kind: "none" };

/** What confirming a set of `id` triggers: rest, the next superset member, or nothing. */
export const afterConfirm = (exercises: RestItem[], id: string): AfterConfirm => {
  const current = exercises.find(e => e.id === id);
  if (!current) return { kind: "none" };

  if (current.supersetGroup) {
    const group = exercises
      .filter(e => e.supersetGroup === current.supersetGroup && e.section === current.section)
      .sort((a, b) => a.position - b.position);
    const index = group.findIndex(e => e.id === id);
    if (index < group.length - 1) return { kind: "next", workoutExerciseId: group[index + 1].id };
  }
  return current.restSec ? { kind: "timer", seconds: current.restSec } : { kind: "none" };
};

export const remainingSec = (endsAt: string, now: Date) =>
  Math.max(0, Math.ceil((Date.parse(endsAt) - now.getTime()) / 1000));

export const extendEndsAt = (endsAt: string, now: Date, seconds: number) =>
  new Date(Math.max(Date.parse(endsAt), now.getTime()) + seconds * 1000).toISOString();
