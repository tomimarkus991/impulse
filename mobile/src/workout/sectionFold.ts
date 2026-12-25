import type { Section } from "../db/types";

/**
 * A done section folds into one row on the workout screen. These are the pure parts: which
 * sections are done, and the grey summary on the folded row.
 */

/** Sections with at least one card where no card is still open (all done or skipped) */
export const doneSections = (cards: { section: string; state: string }[]): Set<Section> => {
  const open = new Set<string>();
  const seen = new Set<string>();
  for (const c of cards) {
    seen.add(c.section);
    if (c.state === "open") open.add(c.section);
  }
  return new Set([...seen].filter(s => !open.has(s)) as Section[]);
};

export type FoldExercise = {
  status: string;
  sets: { warmup: boolean; skipped?: boolean; seconds: number }[];
  /** A drill row's seconds, for a set logged without them (reps, or the timer's target) */
  rowSeconds: number;
};

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The work sets that were done, not skipped */
const doneSets = (e: FoldExercise) => e.sets.filter(s => !s.warmup && !s.skipped);

/**
 * The folded row's summary. Warm-up: "4 drills · 6 min" from its drills' seconds. Main and
 * Accessory: "3 exercises · 9 sets". Skipped exercises leave both numbers.
 */
export const sectionSummary = (section: Section, exercises: FoldExercise[]) => {
  const done = exercises.filter(e => e.status !== "skipped");
  if (!done.length) return "All skipped";
  if (section === "warmup") {
    const seconds = done.reduce(
      (sum, e) => sum + doneSets(e).reduce((s, set) => s + (set.seconds || e.rowSeconds), 0),
      0
    );
    const min = Math.max(1, Math.round(seconds / 60));
    return `${count(done.length, "drill", "drills")} · ${min} min`;
  }
  const sets = done.reduce((sum, e) => sum + doneSets(e).length, 0);
  return `${count(done.length, "exercise", "exercises")} · ${count(sets, "set", "sets")}`;
};
