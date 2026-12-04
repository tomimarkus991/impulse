import { sortLayout, type LayoutChange, type LayoutItem } from "./templateLayout";

type RoutineItem = LayoutItem & { exerciseId: string };
type TodayItem = LayoutItem & { exerciseId: string };

/** "Dips after Wall HSPU", or "first" when it now leads its section. */
export type OrderMove = { exerciseId: string; afterExerciseId: string | null };

/** Indexes of a longest increasing run (not necessarily adjacent) of `values`. */
const longestIncreasing = (values: number[]) => {
  const len = values.map(() => 1);
  const prev = values.map(() => -1);
  for (let i = 0; i < values.length; i++)
    for (let j = 0; j < i; j++)
      if (values[j] < values[i] && len[j] + 1 > len[i]) {
        len[i] = len[j] + 1;
        prev[i] = j;
      }
  const keep = new Set<number>();
  // On a tie keep the later run, so the exercise pulled earlier is the one named as moved
  let i = len.lastIndexOf(Math.max(0, ...len));
  while (i !== -1) {
    keep.add(i);
    i = prev[i];
  }
  return keep;
};

/**
 * What to change in the routine so it runs in today's order. Only routine items also in today's
 * workout (same exercise and section) move, swapping positions among themselves; the rest stay.
 * `moves` names the fewest exercises that moved, for the finish checklist.
 */
export const routineOrder = (
  routine: RoutineItem[],
  today: TodayItem[]
): { changes: LayoutChange[]; moves: OrderMove[] } => {
  const changes: LayoutChange[] = [];
  const moves: OrderMove[] = [];
  for (const section of new Set(routine.map(r => r.section))) {
    const todayOrder = sortLayout(today.filter(t => t.section === section)).map(t => t.exerciseId);
    const rank = (exerciseId: string) => todayOrder.indexOf(exerciseId);
    const inRoutine = sortLayout(routine.filter(r => r.section === section));
    const matched = inRoutine.filter(r => rank(r.exerciseId) !== -1);
    const reordered = [...matched].sort((a, b) => rank(a.exerciseId) - rank(b.exerciseId));
    // Today's order gets the same position slots the matched items had
    reordered.forEach((r, i) => {
      if (r.position !== matched[i].position)
        changes.push({
          id: r.id,
          position: matched[i].position,
          section: r.section,
          supersetGroup: r.supersetGroup,
        });
    });
    // Whatever isn't on the longest run already in routine order is what moved
    const oldIndex = reordered.map(r => matched.indexOf(r));
    const stayed = longestIncreasing(oldIndex);
    reordered.forEach((r, i) => {
      if (!stayed.has(i))
        moves.push({
          exerciseId: r.exerciseId,
          afterExerciseId: reordered[i - 1]?.exerciseId ?? null,
        });
    });
  }
  return { changes, moves };
};

/** How today's supersets differ from the routine's, for the finish checklist. */
export type SupersetChange = {
  /** Today's supersets that are new to the routine, as exercise ids in order */
  together: string[][];
  /** Exercises a routine superset had that are on their own today */
  alone: string[];
};

const partition = (items: { exerciseId: string; supersetGroup: string | null }[]) =>
  new Map(items.map(i => [i.exerciseId, i.supersetGroup]));

/**
 * What to change in the routine so its supersets are today's. Only routine items also in today's
 * workout (same exercise and section) change; they also take today's order, so a superset's
 * members sit together. Null when the supersets are the same.
 */
export const routineSupersets = (
  routine: RoutineItem[],
  today: TodayItem[]
): ({ changes: LayoutChange[] } & SupersetChange) | null => {
  const matched = routine.filter(r =>
    today.some(t => t.exerciseId === r.exerciseId && t.section === r.section)
  );
  const todayOf = partition(today);
  const routineOf = partition(matched);
  const sameGroup = (of: Map<string, string | null>, a: string, b: string) =>
    !!of.get(a) && of.get(a) === of.get(b);
  const ids = matched.map(m => m.exerciseId);
  const differs = ids.some(a =>
    ids.some(b => a !== b && sameGroup(todayOf, a, b) !== sameGroup(routineOf, a, b))
  );
  if (!differs) return null;

  // Today's groups get letters the rest of the routine doesn't use
  const used = new Set(
    routine
      .filter(r => !matched.includes(r))
      .map(r => r.supersetGroup)
      .filter(Boolean)
  );
  const letters = new Map<string, string>();
  const letterFor = (todayLetter: string) => {
    if (!letters.has(todayLetter)) {
      let code = 65;
      while (used.has(String.fromCharCode(code)) && code < 90) code++;
      const letter = String.fromCharCode(code);
      used.add(letter);
      letters.set(todayLetter, letter);
    }
    return letters.get(todayLetter)!;
  };
  // A group counts only with 2+ members that are in the routine
  const members = (letter: string) => ids.filter(id => todayOf.get(id) === letter).length;
  const order = routineOrder(routine, today).changes;
  const changes = matched.flatMap(r => {
    const todayLetter = todayOf.get(r.exerciseId) ?? null;
    const supersetGroup = todayLetter && members(todayLetter) > 1 ? letterFor(todayLetter) : null;
    const position = order.find(c => c.id === r.id)?.position ?? r.position;
    return supersetGroup === r.supersetGroup && position === r.position
      ? []
      : [{ id: r.id, position, section: r.section, supersetGroup }];
  });

  const byToday = sortLayout(today);
  const together = [...letters.keys()]
    .map(letter =>
      byToday.filter(t => todayOf.get(t.exerciseId) === letter && ids.includes(t.exerciseId))
    )
    .filter(group =>
      group.some((a, i) =>
        group.some((b, j) => i !== j && !sameGroup(routineOf, a.exerciseId, b.exerciseId))
      )
    )
    .map(group => group.map(t => t.exerciseId));
  const alone = ids.filter(
    id =>
      !(todayOf.get(id) && members(todayOf.get(id)!) > 1) &&
      ids.some(other => other !== id && sameGroup(routineOf, id, other))
  );
  return { changes, together, alone };
};
