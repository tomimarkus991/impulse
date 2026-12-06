/** A band's assistance rating: "10–15 kg", "10 kg" when only one end is known, null when neither. */
export const formatAssist = (min: number | null, max: number | null): string | null => {
  if (min == null && max == null) return null;
  if (min == null || max == null || min === max) return `${min ?? max} kg`;
  return `${min}–${max} kg`;
};

/** Orders a typed range so the low end is first; either end may be empty. */
export const orderAssist = (
  min: number | null,
  max: number | null
): { assistKg: number | null; assistKgMax: number | null } =>
  min != null && max != null && min > max
    ? { assistKg: max, assistKgMax: min }
    : { assistKg: min, assistKgMax: max };

/**
 * Bands used together: their assistance adds up, so the low ends and high ends are summed. A band
 * with only one end counts it as both; unrated bands are left out; null when none is rated.
 */
export const combinedAssist = (
  bands: { assistKg: number | null; assistKgMax: number | null }[]
): { min: number; max: number } | null => {
  const rated = bands.filter(b => b.assistKg != null || b.assistKgMax != null);
  if (rated.length === 0) return null;
  return rated.reduce(
    (sum, b) => ({
      min: sum.min + (b.assistKg ?? b.assistKgMax!),
      max: sum.max + (b.assistKgMax ?? b.assistKg!),
    }),
    { min: 0, max: 0 }
  );
};
