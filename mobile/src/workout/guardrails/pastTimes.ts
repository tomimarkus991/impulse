import { addDays, addWeeks } from "date-fns";
import type { PainSpot } from "../setTags";
import { markedWeeks, RUN_WEEKS } from "./deload";
import { low, RUN } from "./empty";
import {
  daysBetween,
  fromYmd,
  illIn,
  monday,
  painSessions,
  spotKey,
  trainingWorkouts,
  ymd,
} from "./history";
import { cap, painWarnings, spotLabel } from "./pain";
import { regionOf, regionSpot } from "./regions";
import { BREAK_DAYS, comebacks, wrongAfter, type Wrong } from "./rampUp";
import type { GuardrailInput, Rule } from "./types";
import { volumeWarnings } from "./volume";

export type PastWrong = {
  date: string; // yyyy-MM-dd, local
  before: string;
  outcome: string;
  tone: "red" | "amber";
};
export type PastTimes = { count: number; wrong: PastWrong[] };

/** A comeback's next workout counts as full volume from 90% of the sets before */
const FULL_TENTHS = 9;

const when = (from: Date, date: string) => {
  const n = daysBetween(from, fromYmd(date));
  return n === 0 ? "the same day" : n === 1 ? "1 day later" : `${n} days later`;
};

/**
 * Whether a past time's went-wrong window (`days` after `from`, as wrongAfter counts it) has
 * passed: an open one could still go wrong, so it isn't counted yet
 */
const closed = (input: GuardrailInput, from: string | Date, days: number) =>
  addDays(new Date(from), days).getTime() <= input.now.getTime();

/** "joint:elbow:left" back to its spot */
const spotOf = (key: string): PainSpot => {
  const [kind, part, side] = key.split(":");
  return { kind, part, side: side === "none" ? null : side } as PainSpot;
};

/** The highest pain score of a spot on a day (pain reason only) */
const scoreOn = (input: GuardrailInput, spot: string, date: string) =>
  input.pain
    .filter(p => (p.reason == null || p.reason === "pain") && p.date === date)
    .filter(p => spotKey(p) === spot)
    .reduce((m, p) => Math.max(m, p.score), 0);

/** "Pain 6 in left elbow 5 days later"; `again` when the wrong repeats what came before */
const wrongText = (input: GuardrailInput, w: Wrong, from: Date, again = false): PastWrong => {
  const later = when(from, w.date);
  const date = ymd(from);
  if (w.kind === "pain")
    return {
      date,
      before: "",
      outcome: `Pain ${scoreOn(input, w.spot!, w.date)} in ${spotLabel(spotOf(w.spot!))} ${later}`,
      tone: "red",
    };
  const again_ = again ? " again" : "";
  return w.kind === "sick"
    ? { date, before: "", outcome: `Sick${again_} ${later} 🤒`, tone: "amber" }
    : { date, before: "", outcome: `Injured${again_} ${later} 🤕`, tone: "red" };
};

const rampUp = (input: GuardrailInput): PastTimes => {
  const ws = trainingWorkouts(input.sets);
  const full = comebacks(input).filter(c => c.full && closed(input, c.startedAt, 14));
  const wrong = full.flatMap(c => {
    if (!c.wrong) return [];
    const at = new Date(c.startedAt);
    const prev = ws[ws.findIndex(w => w.id === c.workoutId) - 1];
    const status =
      c.daysOff < BREAK_DAYS
        ? illIn(input.outcomes, Date.parse(prev.startedAt) + 1, at.getTime() - 1)?.status
        : undefined;
    const before = status ? `${cap(status)}, back at 100%` : `${c.daysOff} days off, back at 100%`;
    return [{ ...wrongText(input, c.wrong, at, status === c.wrong.kind), before }];
  });
  return { count: full.length, wrong };
};

/**
 * Each past full week the volume rule fires for this key at Sunday 20:00, from its 5th week on.
 * Capped weeks aren't left out (spec 2.4 says "not capped"): a cap that held keeps the week's sets
 * under the line, so the replay doesn't fire for it anyway.
 */
const volume = (input: GuardrailInput, key: string): PastTimes => {
  const train = input.sets.filter(s => s.source !== "log");
  const first = train.reduce((m, s) => Math.min(m, Date.parse(s.startedAt)), Infinity);
  if (first === Infinity) return { count: 0, wrong: [] };
  let count = 0;
  const wrong: PastWrong[] = [];
  // From the first week with 4 full weeks of history before it, up to last week
  for (let w = addWeeks(monday(new Date(first)), 4); w < monday(input.now); w = addWeeks(w, 1)) {
    const sunday = addDays(w, 6);
    sunday.setHours(20, 0, 0, 0);
    const t = sunday.getTime();
    const fired = volumeWarnings({
      ...input,
      sets: input.sets.filter(s => Date.parse(s.startedAt) <= t),
      outcomes: input.outcomes.filter(o => Date.parse(o.startedAt) <= t),
      now: sunday,
    }).find(v => v.key === key);
    if (!fired || !closed(input, sunday, 14)) continue;
    count++;
    const bad = wrongAfter(input, sunday.toISOString(), 14, ["injured", "pain"]);
    if (bad) wrong.push({ ...wrongText(input, bad, sunday), before: fired.title });
  }
  return { count, wrong };
};

/**
 * Each time this spot's rule fired (replayed on the day of each of its pain sessions) and a
 * training workout within 7 days trained one of its exercises anyway. Went wrong: the spot
 * scored higher, or an injured day, within 14 days of that workout.
 */
const pain = (input: GuardrailInput, key: string): PastTimes => {
  const region = key.slice("pain:".length);
  const rows = input.pain.filter(p => regionOf(p) === region);
  const sessions = painSessions(rows).get(region) ?? [];
  const train = input.sets.filter(s => s.source !== "log");
  const seen = new Set<string>();
  let count = 0;
  const wrong: PastWrong[] = [];
  for (const s of sessions) {
    const fired = painWarnings(
      {
        ...input,
        pain: rows.filter(p => p.date <= s.date),
        now: fromYmd(s.date),
      },
      { carryOngoing: false }
      // The red rule only: the softer card asks about any pain of the last months
    ).find(w => w.key === key && w.severity === "red");
    const ids = fired?.fix?.kind === "skip" ? fired.fix.exerciseIds : [];
    const until = ymd(addDays(fromYmd(s.date), 7));
    const first = train
      .filter(t => ids.includes(t.exerciseId))
      .filter(t => ymd(new Date(t.startedAt)) > s.date && ymd(new Date(t.startedAt)) <= until)
      .sort((a, b) => a.startedAt.localeCompare(b.startedAt))[0];
    // Two firings before the same workout are one time trained anyway
    if (!first || seen.has(first.workoutId) || !closed(input, first.startedAt, 14)) continue;
    seen.add(first.workoutId);
    count++;
    const at = new Date(first.startedAt);
    const day = ymd(at);
    const names = [
      ...new Set(
        train
          .filter(t => t.workoutId === first.workoutId && ids.includes(t.exerciseId))
          .map(t => input.exercises.get(t.exerciseId)?.name ?? t.exerciseId)
      ),
    ].join(", ");
    const label = cap(spotLabel(regionSpot(rows) as PainSpot));
    const end = ymd(addDays(at, 14));
    const higher = sessions.find(o => o.date >= day && o.date <= end && o.score > s.score);
    const injured = wrongAfter(input, first.startedAt, 14, ["injured"]);
    const before = `${label} at ${s.score}, trained ${names}`;
    if (higher && (!injured || higher.date <= injured.date))
      wrong.push({
        date: day,
        before,
        outcome: `${label} at ${higher.score} ${when(at, higher.date)}`,
        tone: "red",
      });
    else if (injured) wrong.push({ ...wrongText(input, injured, at), before });
  }
  return { count, wrong };
};

/** Each finished run of 5+ full weeks with no lighter week; the run still going is today's warning */
const deload = (input: GuardrailInput): PastTimes => {
  const weeks = markedWeeks(input);
  let count = 0;
  const wrong: PastWrong[] = [];
  let run = 0;
  weeks.forEach((w, i) => {
    run = w.count > 0 && !w.lighter ? run + 1 : 0;
    const ends =
      run > 0 && i + 1 < weeks.length && !(weeks[i + 1].count > 0 && !weeks[i + 1].lighter);
    // The run's last moment: Sunday's end
    const end = new Date(addWeeks(w.weekStart, 1).getTime() - 1);
    if (!ends || run < RUN_WEEKS || !closed(input, end, 14)) return;
    count++;
    const bad = wrongAfter(input, end.toISOString(), 14, ["sick", "injured"]);
    if (bad)
      wrong.push({ ...wrongText(input, bad, end), before: `${run} weeks without a lighter week` });
  });
  return { count, wrong };
};

/** Each run of 3 low workouts whose next training workout had ≥ 90% of the run's mean sets */
const empty = (input: GuardrailInput): PastTimes => {
  const ws = trainingWorkouts(input.sets);
  let count = 0;
  const wrong: PastWrong[] = [];
  for (let i = RUN; i < ws.length; i++) {
    const run = ws.slice(i - RUN, i);
    if (!run.every(low)) continue;
    const next = ws[i];
    const sum = run.reduce((n, w) => n + w.sets, 0);
    // next.sets ≥ 0.9 × sum / RUN, in integers
    if (next.sets * 10 * RUN < sum * FULL_TENTHS || !closed(input, next.startedAt, 7)) continue;
    count++;
    const bad = wrongAfter(input, next.startedAt, 7, ["sick", "injured"]);
    if (bad)
      wrong.push({
        ...wrongText(input, bad, new Date(next.startedAt)),
        before: "3 low workouts, then full volume",
      });
  }
  return { count, wrong };
};

/**
 * The override sheet's history (spec 2.4): past times this warning was there and trained through,
 * and the ones that went wrong, newest first. The sheet shows C with any wrong, else D.
 */
export const pastTimes = (rule: Rule, key: string, input: GuardrailInput): PastTimes => {
  const out =
    rule === "rampUp"
      ? rampUp(input)
      : rule === "volume"
        ? volume(input, key)
        : rule === "pain"
          ? pain(input, key)
          : rule === "deload"
            ? deload(input)
            : rule === "empty"
              ? empty(input)
              : { count: 0, wrong: [] };
  return { count: out.count, wrong: [...out.wrong].sort((a, b) => b.date.localeCompare(a.date)) };
};
