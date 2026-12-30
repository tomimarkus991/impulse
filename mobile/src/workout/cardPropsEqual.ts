import { sameData } from "./sameData";

/** A card's member, as the comparison reads it */
type Member = { id: string; exerciseId: string; sets: { id: string }[] };

type Props = { members: Member[] } & Record<string, unknown>;

/** Maps the card reads only with `.get(member.id)` */
const BY_MEMBER = new Set([
  "ghostsByExercise",
  "settingsByExercise",
  "bumpByExercise",
  "heldByExercise",
  "stepByExercise",
  "planBannerByExercise",
  "maxTestByExercise",
  "bumpedByExercise",
  "guardLineByExercise",
  "lockLineByExercise",
  "targetLineByExercise",
  "lastByExercise",
  "lastRestsByExercise",
  "warmupByExercise",
  "drillSwapByExercise",
]);
/** Sets the card reads only with `.has(member.exerciseId)` */
const BY_EXERCISE = new Set(["planIds", "progressIds"]);
/** Props compared by their data, not by being the same object */
const BY_DATA = new Set(["members", "exerciseGroup", "skipHint"]);
/** Props the card only matches against its own members or sets, compared below */
const SCOPED = new Set(["prSets", "nextSet", "askingSetId", "reserveHint", "activityClock"]);

type Scoped = {
  nextSet?: { memberId: string; row: number } | null;
  askingSetId?: string | null;
  reserveHint?: { setId: string; ref: unknown } | null;
  activityClock?: { workoutExerciseId: string } | null;
  prSets?: Map<string, unknown>;
};

/**
 * React.memo's comparison for the workout screen's ExerciseCard: true when the card would draw the
 * same. The screen rebuilds its per-exercise maps (and reloads every row) after each change; a
 * card only needs to draw again when its own members' entries change. Handlers and other
 * functions count only when they are the same function, so the screen passes stable ones.
 */
export const cardPropsEqual = (prev: Props, next: Props): boolean => {
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)]);
  for (const key of keys) {
    if (BY_MEMBER.has(key) || BY_EXERCISE.has(key) || BY_DATA.has(key) || SCOPED.has(key)) continue;
    if (!Object.is(prev[key], next[key])) return false;
  }
  if (!sameData(prev.members, next.members)) return false;
  if (!sameData(prev.exerciseGroup, next.exerciseGroup)) return false;
  if (!sameData(prev.skipHint, next.skipHint)) return false;

  const members = next.members;
  const memberIds = new Set(members.map(m => m.id));
  const setIds = new Set(members.flatMap(m => m.sets.map(s => s.id)));
  for (const key of BY_MEMBER) {
    const a = prev[key] as Map<string, unknown> | undefined;
    const b = next[key] as Map<string, unknown> | undefined;
    if (a === b) continue;
    for (const m of members) if (!sameData(a?.get(m.id), b?.get(m.id))) return false;
  }
  for (const key of BY_EXERCISE) {
    const a = prev[key] as ReadonlySet<string> | undefined;
    const b = next[key] as ReadonlySet<string> | undefined;
    if (a === b) continue;
    for (const m of members) if (!!a?.has(m.exerciseId) !== !!b?.has(m.exerciseId)) return false;
  }

  const p = prev as Scoped;
  const n = next as Scoped;
  if (p.prSets !== n.prSets)
    for (const id of setIds) if (!Object.is(p.prSets?.get(id), n.prSets?.get(id))) return false;
  const nextSetOf = (s: Scoped) =>
    s.nextSet && memberIds.has(s.nextSet.memberId)
      ? `${s.nextSet.memberId}:${s.nextSet.row}`
      : null;
  if (nextSetOf(p) !== nextSetOf(n)) return false;
  const askingOf = (s: Scoped) =>
    s.askingSetId != null && setIds.has(s.askingSetId) ? s.askingSetId : null;
  if (askingOf(p) !== askingOf(n)) return false;
  const hintOf = (s: Scoped) =>
    s.reserveHint && setIds.has(s.reserveHint.setId) ? s.reserveHint : null;
  const ph = hintOf(p);
  const nh = hintOf(n);
  if (ph?.setId !== nh?.setId || ph?.ref !== nh?.ref) return false;
  const clockOf = (s: Scoped) =>
    s.activityClock && memberIds.has(s.activityClock.workoutExerciseId) ? s.activityClock : null;
  return sameData(clockOf(p), clockOf(n));
};
