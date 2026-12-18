import { addDays } from "date-fns";
import {
  daysBetween,
  illBetween,
  illIn,
  isIll,
  logInjuries,
  spotKey,
  trainingWorkouts,
  ymd,
} from "./history";
import type { GuardrailInput, Warning } from "./types";

export const BREAK_DAYS = 7;
/** Days after a comeback in which a sick day, injured day or pain 6+ means it went wrong */
export const STEADY_DAYS = 14;

export const rampUpWarnings = ({ sets, outcomes, pain, now }: GuardrailInput): Warning[] => {
  const last = trainingWorkouts(sets)
    .filter(w => Date.parse(w.startedAt) <= now.getTime())
    .at(-1);
  if (!last) return [];
  const days = daysBetween(new Date(last.startedAt), now);
  // After the last workout: a long injury that began before it and lasts past it counts too, and
  // so does a body log from lifting or sport that is still there
  const ill = illIn(
    [...outcomes, ...logInjuries(pain, now)],
    Date.parse(last.startedAt) + 1,
    now.getTime()
  );
  if (days < BREAK_DAYS && !ill) return [];
  const title =
    days >= BREAK_DAYS ? `Back after ${days} days off` : `Back after being ${ill!.status}`;
  return [
    {
      rule: "rampUp",
      key: `rampUp:${last.id}`,
      severity: "amber",
      subject: "Comeback",
      title,
      reason: "Ease in over 3 workouts",
      level: days,
      fix: { kind: "easeIn", step: 0 },
    },
  ];
};

export type Wrong = { kind: "sick" | "injured" | "pain"; date: string; spot?: string };
export type Comeback = {
  workoutId: string;
  startedAt: string;
  daysOff: number;
  ill: boolean;
  full: boolean;
  wrong: Wrong | null;
};

/** The first sick day, injured day or pain ≥ 6 within `days` after `from` (spec 2.4) */
export const wrongAfter = (
  input: GuardrailInput,
  from: string,
  days: number,
  kinds: Wrong["kind"][] = ["sick", "injured", "pain"]
): Wrong | null => {
  const t0 = Date.parse(from);
  // addDays keeps local time across a daylight-saving change; the comeback's own day is left out
  const t1 = addDays(new Date(from), days).getTime();
  const hits: Wrong[] = [
    ...input.outcomes
      .filter(o => isIll(o) && kinds.includes(o.status))
      .filter(o => Date.parse(o.startedAt) > t0 && Date.parse(o.startedAt) <= t1)
      .map(o => ({ kind: o.status, date: ymd(new Date(o.startedAt)) })),
    ...(kinds.includes("pain") ? input.pain : [])
      .filter(p => (p.reason == null || p.reason === "pain") && p.score >= 6)
      .filter(p => p.date > ymd(new Date(t0)) && p.date <= ymd(new Date(t1)))
      .map(p => ({ kind: "pain" as const, date: p.date, spot: spotKey(p) })),
  ];
  return hits.sort((a, b) => a.date.localeCompare(b.date))[0] ?? null;
};

/** Each first training workout after a break: 7+ days off, or a sick or injured day (spec 2.4) */
export const comebacks = (input: GuardrailInput): Comeback[] => {
  const ws = trainingWorkouts(input.sets);
  return ws.flatMap((cur, i) => {
    if (i === 0) return [];
    const prev = ws[i - 1];
    const daysOff = daysBetween(new Date(prev.startedAt), new Date(cur.startedAt));
    const ill = illBetween(
      input.outcomes,
      Date.parse(prev.startedAt) + 1,
      Date.parse(cur.startedAt) - 1
    );
    if (daysOff < BREAK_DAYS && !ill) return [];
    const before = ws.slice(Math.max(0, i - 3), i);
    const base = before.reduce((n, w) => n + w.sets, 0) / before.length;
    return [
      {
        workoutId: cur.id,
        startedAt: cur.startedAt,
        daysOff,
        ill,
        full: cur.sets >= 0.9 * base,
        wrong: wrongAfter(input, cur.startedAt, STEADY_DAYS),
      },
    ];
  });
};
