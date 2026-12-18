import type { Watched } from "./index";
import { startCards } from "./startCards";
import type { GuardrailAction } from "./types";

/**
 * Exercise ids an open guardrail warning covers, so a step suggestion hides for them (spec 22
 * §Blocks). The finish page and the routine editor have no next workout to read a noBump from,
 * so they ask which exercises a warning would touch if a workout started now: startCards already
 * matches warnings to exercises, so this reuses it rather than re-deriving the rules.
 */
export const guardedExerciseIds = (
  watched: Watched[],
  actions: GuardrailAction[],
  exercises: { exerciseId: string; pattern: string | null; section: string; regions?: string[] }[],
  now: Date
): Set<string> => {
  const cards = startCards(
    watched,
    actions,
    exercises.map(e => ({ ...e, status: "planned" })),
    { id: "", startedAt: now.toISOString() }
  );
  const work = exercises.filter(e => e.section !== "warmup");
  const out = new Set<string>();
  for (const card of cards) {
    switch (card.rule) {
      case "rampUp":
      case "deload":
      case "empty":
        work.forEach(e => out.add(e.exerciseId));
        break;
      case "volume": {
        const fix = card.fix;
        if (fix?.kind === "cap")
          work.filter(e => e.pattern === fix.pattern).forEach(e => out.add(e.exerciseId));
        break;
      }
      case "pain":
      case "massage":
        card.here?.forEach(id => out.add(id));
        break;
    }
  }
  return out;
};
