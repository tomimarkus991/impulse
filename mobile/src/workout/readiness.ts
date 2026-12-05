/** How ready the user feels at the start of a workout, 1–5; one optional tap. */
export const READINESS = [
  { value: 1, face: "😫", label: "Wrecked" },
  { value: 2, face: "😕", label: "Low" },
  { value: 3, face: "😐", label: "Okay" },
  { value: 4, face: "🙂", label: "Good" },
  { value: 5, face: "💪", label: "Great" },
] as const;

export const readinessFace = (value: number | null) =>
  READINESS.find(r => r.value === value)?.face ?? null;

/**
 * The card asks once, at the start: on an active workout with no answer, until a face is tapped,
 * × is tapped (for this visit), or the first set is logged.
 */
export const showReadiness = (
  workout: { status: string; readiness: number | null },
  state: { loggedSets: number; dismissed: boolean }
) =>
  workout.status === "active" &&
  workout.readiness == null &&
  !state.dismissed &&
  state.loggedSets === 0;
