import type { SelectExercise } from "../db/types";
import { formatSeconds } from "./formatTarget";
import type { PlanNextTime } from "./loadPlan";
import type { BumpKind, StepSuggestion } from "./progression";
import { stepReason } from "./stepText";

export type NextTimeLine =
  /** "Pull-up · next time +2.5 kg", "Every set hit 8": information only */
  | { kind: "bump"; weId: string; name: string; text: string; reason: string }
  /** "Pull-up · same load next time", "Set 3 had nothing left" (roadmap 35): information only */
  | { kind: "held"; weId: string; name: string; reason: string }
  /** "Straight-arm raise · stays at 6 kg", a tendon plan's state: information only */
  | ({ kind: "plan"; weId: string; name: string } & PlanNextTime)
  /** "Pike push-up · ready for Wall HSPU", with Use (the routine only) */
  | {
      kind: "step";
      weId: string;
      name: string;
      exerciseId: string;
      section: string;
      steps: { id: string; name: string }[];
      reason: string;
    }
  | {
      kind: "weight";
      weId: string;
      name: string;
      exerciseId: string;
      section: string;
      kg: number;
      reason: string;
    };

type Step = Pick<SelectExercise, "id" | "name" | "archived" | "progressions">;

/** A finished workout's exercise, as the finish page's "Next time" needs it */
export type NextTimeExercise = {
  weId: string;
  name: string;
  exerciseId: string;
  section: string;
  /** The exercise's kind, for the suggestion's "Every set hit 45 s twice" */
  kind: string;
  /** The bump the next workout would start with, as "+2.5 kg" and why */
  bump: { text: string; reason: string } | null;
  /** A bump a set with nothing left held back (roadmap 35), as "Set 3 had nothing left" */
  held?: string | null;
  suggestion: StepSuggestion<Step> | null;
  /** On a tendon plan (or reached its target in this workout): the plan's line, which wins */
  plan?: PlanNextTime | null;
};

/**
 * One line per exercise with something for next time (spec 22 §2), in the exercises' order. A step
 * or weight wins over a bump: Use changes what the bump would step up. With no next workout to
 * read a guardrail block from, a suggestion hides while an open warning covers the exercise
 * (`guarded`, guardedExerciseIds); its bump stays, as the next workout's own block decides it.
 */
export const nextTimeLines = (input: {
  exercises: NextTimeExercise[];
  guarded: Set<string>;
}): NextTimeLine[] =>
  input.exercises.flatMap((e): NextTimeLine[] => {
    const s = input.guarded.has(e.exerciseId) ? null : e.suggestion;
    const at = { weId: e.weId, name: e.name };
    if (e.plan) return [{ kind: "plan", ...at, ...e.plan }];
    const routine = { ...at, exerciseId: e.exerciseId, section: e.section };
    if (s?.kind === "step")
      return [
        {
          kind: "step",
          ...routine,
          steps: s.steps.map(x => ({ id: x.id, name: x.name })),
          reason: stepReason(e.kind, s.targetMax, s.once),
        },
      ];
    if (s?.kind === "weight")
      return [
        { kind: "weight", ...routine, kg: s.kg, reason: stepReason(e.kind, s.targetMax, s.once) },
      ];
    if (e.bump) return [{ kind: "bump", ...at, text: e.bump.text, reason: e.bump.reason }];
    if (e.held) return [{ kind: "held", ...at, reason: e.held }];
    return [];
  });

/**
 * A bump as the finish page says it: "+2.5 kg" (the kinds as bumpRows found them, in row order)
 * and "Every set hit 8", the top of the range this workout's sets all reached.
 */
export const nextBump = (
  kinds: BumpKind[],
  exerciseKind: string,
  loadStepKg: number,
  timeStepSec: number,
  targetMax: number
) => ({
  text: kinds
    .map(k => (k === "kg" ? `+${loadStepKg} kg` : k === "band" ? "next band" : `+${timeStepSec} s`))
    .join(", "),
  reason: `Every set hit ${exerciseKind === "time" ? formatSeconds(targetMax) : targetMax}`,
});
