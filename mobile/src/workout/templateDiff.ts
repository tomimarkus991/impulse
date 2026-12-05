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

/** Planned exercises with zero confirmed sets (warm-ups count) become `skipped` at finish. */
export const toSkip = (done: DoneRef[]) =>
  done.filter(d => d.status === "planned" && (d.confirmedSets ?? d.workSets) === 0).map(d => d.id);

/** What a checklist row says: an icon kind, a bold title, a small grey reason, and one spoken sentence. */
export type DiffRowText = { kind: DiffLine["type"]; title: string; reason: string; label: string };

/**
 * The checklist row for a line. `pastAdds` counts earlier finished workouts of the same preset
 * where this exercise was added on top of the template; the current workout makes one more.
 * `skipped` is a remove line's session row (with its skip label, null without spots); none means
 * the exercise was removed from the workout.
 */
export const diffRowText = (
  line: DiffLine,
  ctx: {
    name: (exerciseId: string) => string;
    pastAdds?: number;
    skipped?: { label: string | null } | null;
  }
): DiffRowText => {
  const { name } = ctx;
  switch (line.type) {
    case "add": {
      const pastAdds = ctx.pastAdds ?? 0;
      const title = name(line.exerciseId);
      const reason = `did ${line.sets} ${line.sets === 1 ? "set" : "sets"}${
        pastAdds > 0 ? ` · added ${pastAdds + 1} times` : ""
      }`;
      return { kind: "add", title, reason, label: `Add ${title} to template, ${reason}` };
    }
    case "remove": {
      const title = name(line.exerciseId);
      const reason = ctx.skipped
        ? ["skipped", ctx.skipped.label].filter(Boolean).join(" · ")
        : "removed from the workout";
      return { kind: "remove", title, reason, label: `Remove ${title} from template, ${reason}` };
    }
    case "sets": {
      const title = name(line.exerciseId);
      const reason = `${line.from} → ${line.to} sets`;
      return { kind: "sets", title, reason, label: `${title}: ${reason}` };
    }
    case "order": {
      const title = "Keep today's order";
      const reason = line.moves
        .map(
          m =>
            `${name(m.exerciseId)} ${m.afterExerciseId ? `after ${name(m.afterExerciseId)}` : "first"}`
        )
        .join(", ");
      return { kind: "order", title, reason, label: `${title}: ${reason}` };
    }
    case "supersets": {
      const title = "Keep today's supersets";
      const reason = [
        ...line.together.map(g => `${g.map(name).join(" + ")} together`),
        ...(line.alone.length ? [`${line.alone.map(name).join(", ")} on their own`] : []),
      ].join("; ");
      return { kind: "supersets", title, reason, label: `${title}: ${reason}` };
    }
  }
};
