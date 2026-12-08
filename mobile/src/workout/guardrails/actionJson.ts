import type { SelectGuardrailAction } from "../../db/types";
import type { Watched } from "./index";
import type { Fix, GuardrailAction, Warning, WeGuardrail } from "./types";

const isObject = (x: unknown): x is Record<string, unknown> =>
  typeof x === "object" && x !== null && !Array.isArray(x);

/** The warning without the state watchList put on it, as stored beside a fix */
export const stripWatched = (w: Warning | Watched): Warning => {
  const { state: _state, action: _action, ...warning } = w as Watched;
  return warning;
};

/**
 * guardrail_action.fix JSON: the fix with the warning it was queued from beside it, which
 * watchList shows once the warning stops firing (spec 3.1)
 */
export const serializeFix = (fix: Fix, warning: Warning | Watched | undefined) =>
  JSON.stringify(warning ? { ...fix, warning: stripWatched(warning) } : fix);

/** A guardrail_action row, its fix JSON split back into `fix` and `warning`; bad JSON is no fix */
export const parseAction = (row: SelectGuardrailAction): GuardrailAction => {
  let fix: Fix | null = null;
  let warning: Warning | undefined;
  if (row.fix) {
    try {
      const parsed: unknown = JSON.parse(row.fix);
      if (isObject(parsed) && typeof parsed.kind === "string") {
        const { warning: w, ...rest } = parsed as Fix & { warning?: Warning };
        fix = rest as Fix;
        warning = w ?? undefined;
      }
    } catch {
      fix = null;
    }
  }
  return {
    id: row.id,
    key: row.key,
    kind: row.kind as GuardrailAction["kind"],
    fix,
    level: row.level,
    createdAt: row.createdAt,
    until: row.until,
    appliedWorkoutId: row.appliedWorkoutId,
    undoneAt: row.undoneAt,
    ...(warning ? { warning } : {}),
  };
};

/** workout_exercise.guardrail JSON; null when none or unreadable */
export const parseWeGuardrail = (json: string | null): WeGuardrail | null => {
  if (!json) return null;
  try {
    const parsed: unknown = JSON.parse(json);
    return isObject(parsed) && Array.isArray(parsed.actionIds) ? (parsed as WeGuardrail) : null;
  } catch {
    return null;
  }
};
