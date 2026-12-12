/**
 * Which rounds of a superset card show their rows. The current round (the one the next row is in)
 * is open and the rest fold to one line each; tapping a round's line flips it. When the current
 * round moves on, the new one opens and the choice made on it is forgotten, while rounds the user
 * opened or closed by hand stay that way. With no current round (all done, or read only) every
 * round is open.
 */
export type RoundsState = {
  /** The round the choices were made under (0 is the first), null when none is current */
  current: number | null;
  /** Rounds the user opened (true) or closed (false) by hand */
  manual: ReadonlyMap<number, boolean>;
};

export const isRoundOpen = (s: RoundsState, round: number) =>
  s.manual.get(round) ?? (s.current == null || round === s.current);

export const toggleRound = (s: RoundsState, round: number): RoundsState => {
  const manual = new Map(s.manual);
  manual.set(round, !isRoundOpen(s, round));
  return { ...s, manual };
};

/**
 * The state for a new current round: the same object while it hasn't changed. The new current
 * round and the one before drop their choices, so the one just finished folds like any other.
 */
export const syncRounds = (s: RoundsState, current: number | null): RoundsState => {
  if (s.current === current) return s;
  const manual = new Map(s.manual);
  if (current != null) manual.delete(current);
  if (s.current != null) manual.delete(s.current);
  return { current, manual };
};
