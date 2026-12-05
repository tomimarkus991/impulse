/** How ready the user feels at the start of a workout, 1–5; one optional tap, drawn as a battery. */
export const READINESS = [
  { value: 1, label: "Wrecked", fill: 0.12, color: "#ff453a" },
  { value: 2, label: "Tired", fill: 0.32, color: "#ff9f0a" },
  { value: 3, label: "Okay", fill: 0.55, color: "#ffd60a" },
  { value: 4, label: "Fresh", fill: 0.78, color: "#9be15d" },
  { value: 5, label: "Fired up", fill: 1, color: "#30d158" },
] as const;

export type ReadinessLevel = (typeof READINESS)[number];

export const readinessLevel = (value: number | null): ReadinessLevel | null =>
  READINESS.find(r => r.value === value) ?? null;

/** eventId → readiness for the calendar cards; workouts without an answer are left out. */
export const readinessByEvent = (rows: { eventId: number; readiness: number | null }[]) =>
  new Map(
    rows.flatMap(r => (r.readiness == null ? [] : [[r.eventId, r.readiness] as [number, number]]))
  );

/** "Push, 45 min" → "Push, 45 min, readiness Fresh" when a readiness was picked. */
export const withReadinessLabel = (label: string, value: number | undefined) => {
  const level = readinessLevel(value ?? null);
  return level ? `${label}, readiness ${level.label}` : label;
};

/** The month pill's corner holds one thing: a sick or injured face wins over the battery. */
export const pillReadiness = (icon: string | null, value: number | undefined) =>
  icon ? null : readinessLevel(value ?? null);

/**
 * The card asks once, at the start: on an active workout with no answer, until a battery is
 * tapped, × is tapped (remembered for that workout), or the first set is logged. "How ready are
 * you?" in the ⋯ menu reopens it on an active workout whatever the rest says, so the answer can
 * be changed.
 */
export const showReadiness = (
  workout: { status: string; readiness: number | null },
  state: { loggedSets: number; dismissed: boolean; reopened: boolean }
) =>
  workout.status === "active" &&
  (state.reopened || (workout.readiness == null && !state.dismissed && state.loggedSets === 0));

/** Workouts whose card was closed with ×; only the newest are kept, older workouts are long done. */
export const DISMISSED_READINESS_MAX = 50;

export const parseDismissedReadiness = (raw: string | null): string[] => {
  try {
    const list: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(list) ? list.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
};

export const pushDismissedReadiness = (list: string[], workoutId: string) =>
  [...list.filter(id => id !== workoutId), workoutId].slice(-DISMISSED_READINESS_MAX);
