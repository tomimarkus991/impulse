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
