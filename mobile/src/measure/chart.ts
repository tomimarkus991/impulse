import { addDays, differenceInCalendarDays, format, startOfDay, subMonths } from "date-fns";
import { fromYmd, ymd } from "../workout/guardrails/history";
import type { IllnessRun } from "../workout/progress/chart";
import { isAfternoon, round1, TREND_DAYS, weightTrend } from "./rules";

export const WEIGHT_RANGES = ["1M", "3M", "6M", "1Y", "3Y", "All"] as const;
export type WeightRange = (typeof WEIGHT_RANGES)[number];
const MONTHS: Record<Exclude<WeightRange, "All">, number> = {
  "1M": 1,
  "3M": 3,
  "6M": 6,
  "1Y": 12,
  "3Y": 36,
};

type Weigh = { at: string; kg: number };

/** Where a range begins, counting back from now; All has no start (spec 2.3) */
export const weightRangeStart = (range: WeightRange, now: Date) =>
  range === "All" ? null : subMonths(now, MONTHS[range]);

/** The weigh-ins inside the range, in the order given */
export const weighInsInRange = <T extends Weigh>(list: T[], range: WeightRange, now: Date) => {
  const start = weightRangeStart(range, now);
  return start ? list.filter(x => new Date(x.at) >= start) : list;
};

/** Ranges with at least one weigh-in; All always */
export const availableWeightRanges = (list: Weigh[], now: Date): WeightRange[] =>
  WEIGHT_RANGES.filter(r => r === "All" || weighInsInRange(list, r, now).length > 0);

/** Latest minus the first in range, oldest-first input; null under two weigh-ins */
export const weightRangeChange = (oldestFirst: Weigh[]) =>
  oldestFirst.length < 2 ? null : round1(oldestFirst.at(-1)!.kg - oldestFirst[0].kg);

/** Mean of the weigh-ins, mornings only when there are any (as the 7-day average) */
const mean = (list: Weigh[]) => {
  const mornings = list.filter(x => !isAfternoon(x.at));
  const use = mornings.length ? mornings : list;
  return round1(use.reduce((sum, x) => sum + x.kg, 0) / use.length);
};

/**
 * The weight line from `from` to `to`: the 7-day average per day where it has one. Where it
 * hasn't (sparse weigh-ins), a day with weigh-ins gets their mean instead, so the line always
 * connects the weigh-ins. `weekly` (3Y and All, spec 2.3) steps a week at a time so a long range
 * stays cheap; a week without an average gets its weigh-ins' mean on the day of the latest one.
 * `to` itself is always sampled, so the line ends at the latest weigh-in. Sorted by day, one point
 * a day at most.
 */
export const weightAverageLine = (list: Weigh[], from: Date, to: Date, weekly = false) => {
  const start = startOfDay(from);
  const days = differenceInCalendarDays(to, start);
  const step = weekly ? 7 : 1;
  const out: { day: Date; average: number }[] = [];
  const push = (day: Date, average: number) => {
    const last = out.at(-1);
    if (!last || day > last.day) out.push({ day, average });
  };
  const add = (day: Date) => {
    const average = weightTrend(list, day).average;
    if (average != null) return push(day, average);
    // The window weightTrend averages: the day itself, or the 7 days ending it
    const end = addDays(day, 1);
    const begin = addDays(end, -(weekly ? TREND_DAYS : 1));
    const inWindow = list.filter(x => {
      const t = new Date(x.at);
      return t >= begin && t < end;
    });
    if (!inWindow.length) return;
    const latest = Math.max(...inWindow.map(x => Date.parse(x.at)));
    push(startOfDay(latest), mean(inWindow));
  };
  for (let i = 0; i < days; i += step) add(addDays(start, i));
  add(startOfDay(to));
  return out;
};

/** 3Y and All draw a weekly line */
export const isWeeklyRange = (range: WeightRange) => range === "3Y" || range === "All";

/**
 * Where the line enters at the left edge when there were weigh-ins before the range: on a straight
 * line from the last one before it (its average) to the range's first line point, so the line
 * starts at the edge instead of looking like nothing came before. Null with nothing before.
 */
export const lineEdge = (
  list: Weigh[],
  line: { day: Date; average: number }[],
  from: Date
): { day: Date; average: number } | null => {
  const t = from.getTime();
  const before = list.filter(x => Date.parse(x.at) < t);
  if (!before.length) return null;
  const last = before.reduce((a, b) => (Date.parse(b.at) > Date.parse(a.at) ? b : a));
  const lastAt = new Date(last.at);
  const prev = weightAverageLine(list, lastAt, lastAt)[0] ?? {
    day: startOfDay(lastAt),
    average: last.kg,
  };
  const day = startOfDay(from);
  const next = line[0];
  if (!next || next.day <= prev.day) return { day, average: prev.average };
  const share = (day.getTime() - prev.day.getTime()) / (next.day.getTime() - prev.day.getTime());
  return { day, average: round1(prev.average + (next.average - prev.average) * share) };
};

/** Time off less than this many days apart reads as one stretch on the weight chart */
const BAND_GAP_DAYS = 7;

export type TimeOffBand = {
  from: Date;
  /** The start of the day after the last one off */
  to: Date;
  injured: boolean;
  sick: boolean;
  /** Short pain or a feels-off spot, from the body log: its own band, never joined with time off */
  pain: boolean;
  /** How many runs of time off it joins */
  runs: number;
  /** Days off in all, gaps between joined runs left out */
  days: number;
};

/** A run of days for a band: a sick or injured workout run, or a body log as one */
export type TimeOffRun = Pick<IllnessRun, "at" | "days" | "until"> & {
  status: IllnessRun["status"] | "pain";
};

/** Pain or a feels-off spot that lasts this many days or more counts as an injury */
export const INJURY_DAYS = 7;

export type TimeOffLog = {
  date: string;
  kind: string;
  status: string;
  lasted: string | null;
  goneOn: string | null;
};

/**
 * Body logs as runs for the weight chart: Unwell is sick from its first day to its last (its
 * goneOn; today while still there). Pain and feels off keep the day they went, so they run to the
 * day before it when they lasted days (two days when it is unknown), one day when shorter, or to
 * today while still there; a week or more is an injury, anything shorter "pain". Massages have no
 * run.
 */
export const bodyLogRuns = (logs: TimeOffLog[], today: Date): TimeOffRun[] =>
  logs.flatMap(l => {
    const unwell = l.kind === "unwell";
    if (!unwell && l.kind !== "pain" && l.kind !== "off") return [];
    const first = fromYmd(l.date);
    const end =
      l.status === "ongoing"
        ? ymd(today)
        : unwell
          ? (l.goneOn ?? l.date)
          : l.lasted === "days"
            ? ymd(addDays(l.goneOn ? fromYmd(l.goneOn) : addDays(first, 2), -1))
            : l.date;
    // Gone the day it started: that day only
    const last = end < l.date ? l.date : end;
    const days = differenceInCalendarDays(fromYmd(last), first) + 1;
    const status = unwell ? "sick" : days >= INJURY_DAYS ? "injured" : "pain";
    return [{ at: first.toISOString(), until: fromYmd(last).toISOString(), days, status }];
  });

/** Runs of one kind (sick, injured or pain) joined into bands when less than `gap` days apart */
const joinRuns = (runs: TimeOffRun[], gap: number): TimeOffBand[] => {
  const sorted = [...runs].sort((a, b) => a.at.localeCompare(b.at));
  const bands: TimeOffBand[] = [];
  for (const r of sorted) {
    const from = startOfDay(new Date(r.at));
    const last = r.until ? startOfDay(new Date(r.until)) : addDays(from, r.days - 1);
    const to = addDays(last, 1);
    const injured = r.status === "injured";
    const pain = r.status === "pain";
    const prev = bands.at(-1);
    const days = differenceInCalendarDays(to, from);
    if (prev && differenceInCalendarDays(from, prev.to) < gap) {
      // Days that overlap the band so far count once
      prev.days += Math.max(0, differenceInCalendarDays(to, from < prev.to ? prev.to : from));
      if (to > prev.to) prev.to = to;
      prev.injured ||= injured;
      prev.sick ||= !injured && !pain;
      prev.runs += 1;
    } else bands.push({ from, to, injured, sick: !injured && !pain, pain, runs: 1, days });
  }
  return bands;
};

/**
 * The charts' sick, injured and pain marks: each run covers its days (start of the first to the
 * end of the last, `until` when known). Sick and injured runs less than a week apart join into
 * one band, so many short runs read as a few soft bands instead of a wall of lines. Pain joins
 * only runs that touch or overlap: a few short niggles stay short. Sick, injured and pain never
 * join each other, so each keeps its own colour.
 */
export const timeOffBands = (runs: TimeOffRun[]): TimeOffBand[] =>
  (["sick", "injured", "pain"] as const)
    .flatMap(status =>
      joinRuns(
        runs.filter(r => r.status === status),
        status === "pain" ? 1 : BAND_GAP_DAYS
      )
    )
    .sort((a, b) => a.from.getTime() - b.from.getTime());

/** A band spanning this many days or fewer is drawn as a small tick on the chart's bottom edge */
export const TICK_DAYS = 2;

/** Whether a band is short enough to draw as a tick instead of a full-height band */
export const isTickBand = (b: TimeOffBand) => differenceInCalendarDays(b.to, b.from) <= TICK_DAYS;

/** A band's fill: faint at 3 days, growing to its strongest at 2 weeks or more */
export const bandOpacity = (b: TimeOffBand) => {
  const share = (Math.min(Math.max(b.days, 3), 14) - 3) / 11;
  return Math.round((0.1 + share * 0.2) * 100) / 100;
};

/** A first-to-last day range, as short as reads clearly: 3–21 Dec 2024, 28 Nov–3 Dec 2024 */
export const dayRange = (from: Date, last: Date) => {
  if (differenceInCalendarDays(last, from) <= 0) return format(from, "d MMM yyyy");
  if (from.getFullYear() !== last.getFullYear()) {
    return `${format(from, "d MMM yyyy")}–${format(last, "d MMM yyyy")}`;
  }
  if (from.getMonth() !== last.getMonth()) {
    return `${format(from, "d MMM")}–${format(last, "d MMM yyyy")}`;
  }
  return `${format(from, "d")}–${format(last, "d MMM yyyy")}`;
};

/** A held band read out: "Sick · 3–21 Dec 2024 · 17 days", a joined one with its stretches */
export const bandLabel = (b: TimeOffBand) => {
  const what = b.pain ? "Pain or off" : b.injured ? "Injured" : "Sick";
  const parts = [what, dayRange(b.from, addDays(b.to, -1))];
  if (b.runs > 1) parts.push(`${b.runs} stretches`);
  parts.push(`${b.days} day${b.days === 1 ? "" : "s"}`);
  return parts.join(" · ");
};

/** A year's weigh-ins summed up: lowest, highest, mean (to 0.1 kg) and how many */
export const weighInStats = (list: Weigh[]) => {
  if (!list.length) return null;
  const kgs = list.map(x => x.kg);
  return {
    low: Math.min(...kgs),
    high: Math.max(...kgs),
    average: round1(kgs.reduce((a, b) => a + b, 0) / kgs.length),
    count: kgs.length,
  };
};

/** The years that have weigh-ins, oldest first */
export const weighInYears = (list: Weigh[]): number[] =>
  [...new Set(list.map(x => new Date(x.at).getFullYear()))].sort((a, b) => a - b);

/** One calendar year on the weight chart: 1 Jan to the end of 31 Dec, or to now this year */
export const yearSpan = (year: number, now: Date) => {
  const from = new Date(year, 0, 1);
  const end = new Date(year, 11, 31, 23, 59, 59, 999);
  return { from, to: end < now ? end : now };
};

/**
 * Where the line leaves at the right edge of a past span: on a straight line from its last point
 * to the next weigh-in after it (that one's average), so a past year runs out to 31 Dec. Null
 * with nothing weighed after `to`.
 */
export const lineExit = (
  list: Weigh[],
  line: { day: Date; average: number }[],
  to: Date
): { day: Date; average: number } | null => {
  const t = to.getTime();
  const after = list.filter(x => Date.parse(x.at) > t);
  if (!after.length) return null;
  const first = after.reduce((a, b) => (Date.parse(b.at) < Date.parse(a.at) ? b : a));
  const firstAt = new Date(first.at);
  const next = weightAverageLine(list, firstAt, firstAt)[0] ?? {
    day: startOfDay(firstAt),
    average: first.kg,
  };
  const day = startOfDay(to);
  const prev = line.at(-1);
  if (!prev || prev.day >= day) return prev ? null : { day, average: next.average };
  const share = (day.getTime() - prev.day.getTime()) / (next.day.getTime() - prev.day.getTime());
  return { day, average: round1(prev.average + (next.average - prev.average) * share) };
};

/**
 * Which weigh-in dots to draw (indices into `xs`, oldest first): each at least `gap` px from the one
 * before, so a busy range stays readable and the time-off bands stay easy to hold. The newest dot
 * is always kept; it takes the place of a kept dot too close to it.
 */
export const spacedDots = (xs: number[], gap: number): number[] => {
  const kept: number[] = [];
  xs.forEach((x, i) => {
    if (!kept.length || x - xs[kept.at(-1)!] >= gap) kept.push(i);
  });
  const newest = xs.length - 1;
  if (newest >= 0 && kept.at(-1) !== newest) {
    if (kept.length > 1 && xs[newest] - xs[kept.at(-1)!] < gap) kept[kept.length - 1] = newest;
    else kept.push(newest);
  }
  return kept;
};
