import type { Pattern } from "../../db/types";

/**
 * Timer routines that count toward the weekly volume without any sets: each finished run adds
 * `weight` of a set to `pattern`. Keyed by the routine's title as the old timer app had it.
 */
export const TIMER_CREDITS: Record<string, { pattern: Pattern; weight: number }> = {
  full: { pattern: "mobility", weight: 0.5 },
};

export type TimerCredit = { startedAt: string; pattern: Pattern; weight: number };
