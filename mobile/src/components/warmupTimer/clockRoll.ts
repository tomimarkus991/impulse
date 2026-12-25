/** The biggest change the clock counts through second by second: − / + 5 s */
const TALLY_MAX = 5;

/**
 * The seconds the clock shows on its way from `from` to `to`. A − / + 5 s change counts through
 * every second between, while a normal tick, a new step or a new half goes straight there.
 */
export const tallyPath = (from: number, to: number): number[] => {
  const delta = to - from;
  if (!delta) return [];
  if (Math.abs(delta) < 2 || Math.abs(delta) > TALLY_MAX) return [to];
  const step = Math.sign(delta);
  return Array.from({ length: Math.abs(delta) }, (_, i) => from + step * (i + 1));
};
