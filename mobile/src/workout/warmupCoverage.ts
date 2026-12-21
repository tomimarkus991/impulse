/**
 * Whether a workout's own Warm-up covers what its work loads (roadmap 13): the joints its Main
 * and Accessory exercises load against the joints its Warm-up exercises move. The ready warm-up
 * card only shows for an empty Warm-up; a Warm-up that misses a joint gets one small line with a
 * drill or two for it, and one that covers everything gets nothing.
 */

/** The joints a warm-up drill can loosen; fingers have no drill */
const WARMUP_JOINTS = [
  "wrist",
  "elbow",
  "shoulder",
  "trapezius_neck",
  "lower_back",
  "knee",
  "ankle",
] as const;

const JOINT_WORDS: Record<string, string> = {
  wrist: "wrists",
  elbow: "elbows",
  shoulder: "shoulders",
  trapezius_neck: "neck",
  lower_back: "lower back",
  knee: "knees",
  ankle: "ankles",
};

/**
 * The joints the work (`workIds`) loads that the Warm-up (`warmupIds`) doesn't move, and the
 * drills from `pool` that cover them: one per joint, the one with the fewest joints (then pool
 * order), a drill covering several counting for all. A joint no drill in the pool covers isn't
 * named, and a drill already in the workout is never offered. Null for an empty Warm-up or
 * nothing missing.
 */
export const warmupGap = (
  workIds: string[],
  warmupIds: string[],
  pool: string[],
  jointsOf: (exerciseId: string) => string[]
): { missing: string[]; drillIds: string[] } | null => {
  if (!warmupIds.length) return null;
  const have = new Set([...workIds, ...warmupIds]);
  const loaded = new Set(workIds.flatMap(jointsOf));
  const covered = new Set(warmupIds.flatMap(jointsOf));
  const gaps = WARMUP_JOINTS.filter(j => loaded.has(j) && !covered.has(j));
  const drillIds: string[] = [];
  const fixed = new Set<string>();
  for (const joint of gaps) {
    if (fixed.has(joint)) continue;
    // The drill aimed at the joint: the fewest joints wins, then the pool's order. Jumping jacks
    // touch the shoulders, but band dislocates are the shoulder drill
    const drill = pool
      .filter(id => !have.has(id) && !drillIds.includes(id) && jointsOf(id).includes(joint))
      .reduce<string | undefined>(
        (best, id) => (!best || jointsOf(id).length < jointsOf(best).length ? id : best),
        undefined
      );
    if (!drill) continue;
    drillIds.push(drill);
    jointsOf(drill).forEach(j => fixed.add(j));
  }
  const missing = gaps.filter(j => fixed.has(j));
  return drillIds.length ? { missing, drillIds } : null;
};

/** "Nothing for wrists or neck yet" */
export const gapLine = (missing: string[]) => {
  const words = missing.map(j => JOINT_WORDS[j] ?? j);
  const list =
    words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} or ${words.at(-1)}`;
  return `Nothing for ${list} yet`;
};

/** An exercise's joints (its `areas` JSON); none for an unknown exercise or unreadable list */
export const jointsOfExercise = (exercise: { areas: string } | undefined): string[] => {
  if (!exercise) return [];
  try {
    const v: unknown = JSON.parse(exercise.areas);
    return Array.isArray(v) ? v.filter((a): a is string => typeof a === "string") : [];
  } catch {
    return [];
  }
};
