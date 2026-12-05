import type { OrderMove, SupersetChange } from "./routineOrder";
import type { LayoutChange } from "./templateLayout";

type TemplateRef = { id: string; exerciseId: string; sets: number };
/** workSets = confirmed non-warm-up sets; confirmedSets (optional) = all confirmed sets. */
type DoneRef = {
  id: string;
  exerciseId: string;
  status: string;
  plannedSets: number;
  workSets: number;
  confirmedSets?: number;
};

export type DiffLine =
  | { type: "add"; workoutExerciseId: string; exerciseId: string; sets: number; checked: boolean }
  | { type: "remove"; templateItemId: string; exerciseId: string; checked: boolean }
  | {
      type: "sets";
      templateItemId: string;
      exerciseId: string;
      from: number;
      to: number;
      checked: boolean;
    }
  | {
      /** Run the routine in today's order; `moves` names what moved, `changes` does it */
      type: "order";
      moves: OrderMove[];
      changes: LayoutChange[];
      checked: boolean;
    }
  | ({
      /** Group the routine like today's supersets; `changes` does it */
      type: "supersets";
      changes: LayoutChange[];
      checked: boolean;
    } & SupersetChange);

/**
 * Differences from the template, in the order: added, skipped, removed from the workout, more sets.
 * Run after toSkip is applied.
 */
export const templateDiff = (template: TemplateRef[], done: DoneRef[]): DiffLine[] => {
  const itemFor = (exerciseId: string) => template.find(t => t.exerciseId === exerciseId);

  const added: DiffLine[] = done
    .filter(d => d.status === "added" && d.workSets > 0 && !itemFor(d.exerciseId))
    .map(d => ({
      type: "add",
      workoutExerciseId: d.id,
      exerciseId: d.exerciseId,
      sets: d.workSets,
      checked: false,
    }));

  const removed: DiffLine[] = done
    .filter(d => d.status === "skipped")
    .flatMap(d => {
      const t = itemFor(d.exerciseId);
      return t
        ? [
            {
              type: "remove" as const,
              templateItemId: t.id,
              exerciseId: d.exerciseId,
              checked: false,
            },
          ]
        : [];
    });

  // "Remove from workout" deletes the session row, so its template item has no row left
  const removedFromWorkout: DiffLine[] = template
    .filter(t => !done.some(d => d.exerciseId === t.exerciseId))
    .map(t => ({ type: "remove", templateItemId: t.id, exerciseId: t.exerciseId, checked: false }));

  const more: DiffLine[] = done
    .filter(d => d.status === "planned" && d.workSets > d.plannedSets)
    .flatMap(d => {
      const t = itemFor(d.exerciseId);
      return t
        ? [
            {
              type: "sets" as const,
              templateItemId: t.id,
              exerciseId: d.exerciseId,
              from: t.sets,
              to: d.workSets,
              checked: false,
            },
          ]
        : [];
    });

  return [...added, ...removed, ...removedFromWorkout, ...more];
};

/**
 * The small grey line under a "Remove X from template" line, saying why it's suggested.
 * `statusBefore` is the exercise's status before finishing (undefined: removed from the workout).
 */
export const removeReason = (statusBefore: string | undefined) =>
  statusBefore === undefined
    ? "Suggested because you removed it from this workout"
    : statusBefore === "skipped"
      ? "Suggested because you skipped it today"
      : "Suggested because you didn't do it today";

/** Planned exercises with zero confirmed sets (warm-ups count) become `skipped` at finish. */
export const toSkip = (done: DoneRef[]) =>
  done.filter(d => d.status === "planned" && (d.confirmedSets ?? d.workSets) === 0).map(d => d.id);

/**
 * The checklist text for a line. `pastAdds` counts earlier finished workouts of the same preset
 * where this exercise was added on top of the template; the current workout makes one more.
 */
export const diffLineText = (
  line: Exclude<DiffLine, { type: "order" } | { type: "supersets" }>,
  name: string,
  pastAdds = 0
) =>
  line.type === "add"
    ? `Add ${name} to template${pastAdds > 0 ? ` · added ${pastAdds + 1} times` : ""}`
    : line.type === "remove"
      ? `Remove ${name} from template`
      : `${name}: ${line.from} → ${line.to} sets`;

/** "Keep today's supersets: Raises + Dips together; Pike, L-sit on their own" */
export const supersetLineText = (change: SupersetChange, name: (exerciseId: string) => string) => {
  const parts = [
    ...change.together.map(g => `${g.map(name).join(" + ")} together`),
    ...(change.alone.length ? [`${change.alone.map(name).join(", ")} on their own`] : []),
  ];
  return `Keep today's supersets: ${parts.join("; ")}`;
};

/** "Keep today's order: Dips after Wall HSPU, Pike first" */
export const orderLineText = (moves: OrderMove[], name: (exerciseId: string) => string) =>
  `Keep today's order: ${moves
    .map(
      m =>
        `${name(m.exerciseId)} ${m.afterExerciseId ? `after ${name(m.afterExerciseId)}` : "first"}`
    )
    .join(", ")}`;
