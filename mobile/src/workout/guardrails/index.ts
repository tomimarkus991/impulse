import { deloadWarnings } from "./deload";
import { droppedOutWarnings } from "./droppedOut";
import { EASE_SPOT_LAST } from "./easeSpot";
import { emptyWarnings } from "./empty";
import { daysBetween } from "./history";
import { massageWarnings } from "./massage";
import { painWarnings } from "./pain";
import { rampUpWarnings } from "./rampUp";
import { sideGapWarnings } from "./sideGap";
import {
  capLapses,
  EASE_STEPS,
  type GuardrailAction,
  type GuardrailInput,
  type Warning,
} from "./types";
import { volumeWarnings } from "./volume";

const ORDER = { red: 0, amber: 1, blue: 2 } as const;
/** Red, amber, blue, the worst first within each */
const bySeverity = (a: Warning, b: Warning) =>
  ORDER[a.severity] - ORDER[b.severity] || b.level - a.level;

export const allWarnings = (input: GuardrailInput): Warning[] =>
  [
    rampUpWarnings,
    painWarnings,
    massageWarnings,
    volumeWarnings,
    emptyWarnings,
    deloadWarnings,
    droppedOutWarnings,
    sideGapWarnings,
  ]
    .flatMap(f => f(input))
    .sort(bySeverity);

export type WarningState = "open" | "queued" | "active";
export type Watched = Warning & { state: WarningState; action: GuardrailAction | null };

/** How long a queued pain skip waits for an exercise of its spot (the pain rule's 14 days) */
const SKIP_QUEUE_DAYS = 14;

/**
 * A fix still to apply (queued; a cap for 7 days, a pain skip or ease back in for 14 days) or
 * still applying (ease in or ease back in before its last step, a deload before its `until`),
 * spec 2.2, 2.5 and 3.1
 */
export const isLive = (a: GuardrailAction, now: Date) => {
  if (a.kind !== "fix" || a.undoneAt || !a.fix) return false;
  // An ease back in past its last step is over, also one its climb ended early (spec 2.5)
  if (a.fix.kind === "easeSpot" && a.fix.step > EASE_SPOT_LAST) return false;
  if (a.appliedWorkoutId == null) {
    if (a.fix.kind === "cap") return capLapses(a.createdAt) > now.getTime();
    // A pain fix waiting for an exercise of the spot: after 14 days the pain may be gone
    if (a.fix.kind === "skip" || a.fix.kind === "easeSpot")
      return Date.parse(a.createdAt) + SKIP_QUEUE_DAYS * 86_400_000 > now.getTime();
    return true;
  }
  if (a.fix.kind === "easeIn") return a.fix.step < EASE_STEPS.length;
  if (a.fix.kind === "easeSpot") return true;
  if (a.fix.kind === "deload") return Date.parse(a.fix.until) > now.getTime();
  return false;
};

const stateOf = (a: GuardrailAction): WarningState => (a.appliedWorkoutId ? "active" : "queued");

/**
 * Whether a dismissal still hides the warning. "Dismiss for 7 days" has an `until` and gives way
 * early when the warning gets worse; for dropped out, days since only grow, which is not worse.
 * "I've removed this" (dropped out only) has no `until`: it hides until the exercise is done again,
 * seen as a later last-done day than the one it was removed with (level is days since it).
 */
const hides = (a: GuardrailAction, w: Warning, now: Date) => {
  if (a.until == null)
    return w.rule === "droppedOut" && w.level >= a.level + daysBetween(new Date(a.createdAt), now);
  return Date.parse(a.until) > now.getTime() && (w.rule === "droppedOut" || w.level <= a.level);
};

/**
 * Warnings to show: dismissed ones hidden unless worse, each with its fix's state. A live fix whose
 * warning stopped firing (the comeback was trained, so ramp-up is quiet) still shows, from the
 * warning saved in its action, so "Easing in · day 2 of 3" stays visible (spec 3.1). Sorted as
 * allWarnings sorts, one row per key.
 */
export const watchList = (
  warnings: Warning[],
  actions: GuardrailAction[],
  now: Date
): Watched[] => {
  const rows: Watched[] = warnings.flatMap((w): Watched[] => {
    const mine = actions.filter(a => a.key === w.key);
    const dismissed = mine.some(a => a.kind === "dismiss" && hides(a, w, now));
    if (dismissed) return [];
    const live = mine.find(a => isLive(a, now)) ?? null;
    return [{ ...w, state: live ? stateOf(live) : "open", action: live }];
  });
  for (const a of actions)
    if (
      a.warning &&
      isLive(a, now) &&
      !rows.some(r => r.key === a.key) &&
      !warnings.some(w => w.key === a.key)
    )
      rows.push({ ...a.warning, state: stateOf(a), action: a });
  return rows.sort(bySeverity);
};
