import {
  addDays,
  addHours,
  differenceInCalendarDays,
  format,
  isSameMonth,
  isSameYear,
} from "date-fns";

/**
 * Calendar events that last several days. An event is stored with a start and an end: a one-day
 * event ends 2 hours after it starts, and an event of n days ends 2 hours after the same time on
 * its last day. So the span is the whole days between start and end, plus one: anything under a
 * day is a one-day event, and the 2 hours absorb a lost hour when clocks change.
 */

type Timed = { start: string; end: string };

const DAY_MS = 24 * 60 * 60 * 1000;
/** A one-day event's length, and what a longer one runs past its last day's start time */
const LENGTH_HOURS = 2;

/** The end to store for an event starting at `start` that lasts `days` days (1 for one day). */
export const spanEnd = (start: Date, days: number) =>
  addHours(addDays(start, Math.max(1, Math.floor(days)) - 1), LENGTH_HOURS);

/** How many calendar days an event covers: 1 for an ordinary event. */
export const eventDays = ({ start, end }: Timed) =>
  Math.max(1, Math.floor((Date.parse(end) - Date.parse(start)) / DAY_MS) + 1);

/** The event's last day (its start time on that day). */
export const lastDay = (event: Timed) => addDays(new Date(event.start), eventDays(event) - 1);

/** Which day of the event `day` is, from 1, or null when the event isn't on it. */
export const dayOfEvent = (event: Timed, day: Date) => {
  const n = differenceInCalendarDays(day, new Date(event.start)) + 1;
  return n >= 1 && n <= eventDays(event) ? n : null;
};

/** "Day 2 of 3", or null for a one-day event or a day it isn't on. */
export const dayOfLabel = (event: Timed, day: Date) => {
  const days = eventDays(event);
  const n = dayOfEvent(event, day);
  return days > 1 && n ? `Day ${n} of ${days}` : null;
};

/** "14–16 Aug", "30 Aug – 1 Sep", "30 Dec 2026 – 2 Jan 2027"; one day is "14 Aug". */
export const spanRange = (start: Date, days: number) => {
  const end = addDays(start, Math.max(1, days) - 1);
  if (days <= 1) return format(start, "d MMM");
  if (!isSameYear(start, end))
    return `${format(start, "d MMM yyyy")} – ${format(end, "d MMM yyyy")}`;
  if (!isSameMonth(start, end)) return `${format(start, "d MMM")} – ${format(end, "d MMM")}`;
  return `${format(start, "d")}–${format(end, "d MMM")}`;
};

/** "3 days · 14–16 Aug", or "1 day · 14 Aug". */
export const spanCaption = (start: Date, days: number) =>
  `${days} ${days === 1 ? "day" : "days"} · ${spanRange(start, days)}`;

/** A multi-day event's piece in one week row of the month view. */
export type WeekSegment<E> = {
  event: E;
  /** The first column it covers, 0–6 */
  col: number;
  /** Columns it covers in this row */
  length: number;
  /** It began in this row (round left end); otherwise it wraps in from the row above */
  starts: boolean;
  /** It ends in this row (round right end); otherwise it wraps onto the next row */
  ends: boolean;
  /** Its row among the bars, from 0, so overlapping bars stack instead of covering each other */
  lane: number;
};

/**
 * The pieces of the multi-day events that fall in the 7 days from `weekStart`, each given a lane:
 * bars are placed by start (longer first on a tie), each on the lowest lane free over its columns.
 */
export const weekSegments = <E extends Timed>(events: E[], weekStart: Date): WeekSegment<E>[] => {
  const pieces = events
    .filter(e => eventDays(e) > 1)
    .flatMap(event => {
      const first = differenceInCalendarDays(new Date(event.start), weekStart);
      const last = first + eventDays(event) - 1;
      if (last < 0 || first > 6) return [];
      const col = Math.max(0, first);
      const end = Math.min(6, last);
      return [{ event, col, length: end - col + 1, starts: first >= 0, ends: last <= 6 }];
    })
    .sort(
      (a, b) => a.col - b.col || b.length - a.length || a.event.start.localeCompare(b.event.start)
    );

  const lanes: number[] = []; // lane → the first free column
  return pieces.map(p => {
    let lane = lanes.findIndex(free => free <= p.col);
    if (lane === -1) lane = lanes.length;
    lanes[lane] = p.col + p.length;
    return { ...p, lane };
  });
};

/**
 * Adds each multi-day event to every day it covers after its first, so a day lists everything on
 * it. `byStartDay` is keyed by `keyOf(day)` and holds events on the day they start; multi-day
 * events come first on the days they continue onto, like all-day events.
 */
export const spreadOverDays = <E extends Timed>(
  byStartDay: Map<string, E[]>,
  keyOf: (day: Date) => string
): Map<string, E[]> => {
  let out: Map<string, E[]> | null = null;
  for (const events of byStartDay.values()) {
    for (const event of events) {
      const days = eventDays(event);
      for (let i = 1; i < days; i++) {
        out ??= new Map(byStartDay);
        const key = keyOf(addDays(new Date(event.start), i));
        out.set(key, [event, ...(out.get(key) ?? [])]);
      }
    }
  }
  return out ?? byStartDay;
};
