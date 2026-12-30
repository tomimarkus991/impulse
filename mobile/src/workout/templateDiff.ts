import type { IconName } from "../components/ui/Icon";
import type { OrderMove, SupersetChange } from "./routineOrder";
import type { LayoutChange } from "./templateLayout";
import { readyWarmup, type ReadyWarmupKey } from "./readyWarmups";
import type { Section } from "../db/types";
import { SECTIONS } from "./labels";

type TemplateRef = { id: string; exerciseId: string; sets: number };
/** workSets = confirmed non-warm-up sets; confirmedSets (optional) = all confirmed sets. */
type DoneRef = {
  id: string;
  exerciseId: string;
  status: string;
  plannedSets: number;
  workSets: number;
  confirmedSets?: number;
  /** Skipped by a guardrail fix (spec 5): no "remove from routine" line */
  guardrailSkip?: boolean;
  /** A guardrail swapped in an easier step: the routine exercise it stands in for */
  routineExerciseId?: string;
};

/** The routine exercise a row counts as: the one an easier step replaced, else its own */
const routineId = (d: DoneRef) => d.routineExerciseId ?? d.exerciseId;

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
    } & SupersetChange)
  | {
      /** A ready warm-up added today (readyWarmups.addedWarmup): its drills join Warm-up as one line */
      type: "warmup";
      key: ReadyWarmupKey;
      workoutExerciseIds: string[];
      checked: boolean;
    };

/**
 * Differences from the template, in the order: added, skipped, removed from the workout, more sets.
 * Run after toSkip is applied.
 */
export const templateDiff = (template: TemplateRef[], done: DoneRef[]): DiffLine[] => {
  const itemFor = (exerciseId: string) => template.find(t => t.exerciseId === exerciseId);

  const added: DiffLine[] = done
    .filter(d => d.status === "added" && d.workSets > 0 && !itemFor(routineId(d)))
    .map(d => ({
      type: "add",
      workoutExerciseId: d.id,
      exerciseId: d.exerciseId,
      sets: d.workSets,
      checked: false,
    }));

  const removed: DiffLine[] = done
    .filter(d => d.status === "skipped" && !d.guardrailSkip)
    .flatMap(d => {
      const t = itemFor(routineId(d));
      return t
        ? [
            {
              type: "remove" as const,
              templateItemId: t.id,
              exerciseId: t.exerciseId,
              checked: false,
            },
          ]
        : [];
    });

  // "Remove from workout" deletes the session row, so its template item has no row left
  const removedFromWorkout: DiffLine[] = template
    .filter(t => !done.some(d => routineId(d) === t.exerciseId))
    .map(t => ({ type: "remove", templateItemId: t.id, exerciseId: t.exerciseId, checked: false }));

  const more: DiffLine[] = done
    .filter(d => d.status === "planned" && d.workSets > d.plannedSets)
    .flatMap(d => {
      const t = itemFor(routineId(d));
      return t
        ? [
            {
              type: "sets" as const,
              templateItemId: t.id,
              exerciseId: t.exerciseId,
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

/**
 * What a checklist row says: an icon kind, a bold title, a small grey reason, and one spoken
 * sentence. `action` is the coloured words that say what ticking does, before or after the title
 * ("Add Face pulls", "Bench press 3 → 4 sets"), so the row reads without knowing the icons.
 * `reasonIcon` is a skip's reason, drawn before the grey line.
 */
export type DiffRowText = {
  kind: DiffLine["type"];
  title: string;
  reason: string;
  reasonIcon?: IconName;
  label: string;
  action?: { text: string; at: "start" | "end" };
};

/**
 * The checklist row for a line. `pastAdds` counts earlier finished workouts of the same preset
 * where this exercise was added on top of the template; the current workout makes one more.
 * `skipped` is a remove line's session row (with its skip label and icon, null without spots);
 * none means the exercise was removed from the workout.
 */
export const diffRowText = (
  line: DiffLine,
  ctx: {
    name: (exerciseId: string) => string;
    pastAdds?: number;
    skipped?: { label: string | null; icon?: IconName } | null;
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
      return {
        kind: "add",
        title,
        reason,
        label: `Add ${title} to template, ${reason}`,
        action: { text: "Add", at: "start" },
      };
    }
    case "remove": {
      const title = name(line.exerciseId);
      const reason = ctx.skipped
        ? ["skipped", ctx.skipped.label].filter(Boolean).join(" · ")
        : "removed from the workout";
      return {
        kind: "remove",
        title,
        reason,
        ...(ctx.skipped?.label && ctx.skipped.icon ? { reasonIcon: ctx.skipped.icon } : {}),
        label: `Remove ${title} from template, ${reason}`,
        action: { text: "Remove", at: "start" },
      };
    }
    case "sets": {
      const title = name(line.exerciseId);
      const change = `${line.from} → ${line.to} sets`;
      const reason = `you did ${line.to} today`;
      return {
        kind: "sets",
        title,
        reason,
        label: `${title}: ${change}, ${reason}`,
        action: { text: change, at: "end" },
      };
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
    case "warmup": {
      const title = readyWarmup(line.key).title;
      const n = line.workoutExerciseIds.length;
      const reason = `${n} ${n === 1 ? "drill" : "drills"} in Warm-up, from now on`;
      return {
        kind: "warmup",
        title,
        reason,
        label: `Add the ${title} to the template, ${reason}`,
        action: { text: "Add", at: "start" },
      };
    }
  }
};

/** How many changes the saved toast names before "+N more" */
const TOAST_NAMES = 2;

/**
 * The toast line after saving ticked rows: "Dips removed, Face pulls added +2 more"; null with
 * nothing ticked.
 */
export const savedChangesText = (rows: DiffRowText[]): string | null => {
  if (!rows.length) return null;
  const phrase = (r: DiffRowText) => {
    switch (r.kind) {
      case "add":
        return `${r.title} added`;
      case "remove":
        return `${r.title} removed`;
      case "sets":
        return `${r.title} ${r.action?.text ?? ""}`.trim();
      case "order":
        return "today's order kept";
      case "supersets":
        return "today's supersets kept";
      case "warmup":
        return `${r.title} added`;
    }
  };
  const named = rows.slice(0, TOAST_NAMES).map(phrase);
  const text = named.join(", ");
  const rest = rows.length - named.length;
  return rest > 0 ? `${text} +${rest} more` : text;
};

/**
 * The checklist in the routine's sections: Warm-up, Main, Accessory, then the order and superset
 * lines, which span sections (`section` null). An add's section is today's row's, a remove's or
 * sets line's the routine row's. Empty groups are left out; `index` is the line's place in `lines`.
 */
export const checklistGroups = (
  lines: DiffLine[],
  sections: {
    row: (workoutExerciseId: string) => string | undefined;
    item: (templateItemId: string) => string | undefined;
  }
): { section: Section | null; items: { line: DiffLine; index: number }[] }[] => {
  const sectionOf = (line: DiffLine): Section | null => {
    const s =
      line.type === "warmup"
        ? "warmup"
        : line.type === "add"
          ? sections.row(line.workoutExerciseId)
          : line.type === "remove" || line.type === "sets"
            ? sections.item(line.templateItemId)
            : undefined;
    // An unknown section (shouldn't happen) reads as Main rather than vanish
    if (line.type === "order" || line.type === "supersets") return null;
    return SECTIONS.includes(s as Section) ? (s as Section) : "main";
  };
  const items = lines.map((line, index) => ({ line, index, section: sectionOf(line) }));
  return [...SECTIONS, null].flatMap(section => {
    const of = items.filter(i => i.section === section).map(({ line, index }) => ({ line, index }));
    return of.length ? [{ section, items: of }] : [];
  });
};
