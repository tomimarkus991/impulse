import {
  addDays,
  endOfMonth,
  endOfWeek,
  isAfter,
  isSameDay,
  isSameMonth,
  startOfDay,
  startOfMonth,
} from "date-fns";
import { weekStartOf } from "./week";

/** The month's days in Monday weeks, padded with the days of the months around it. */
export const monthWeeks = (month: Date): Date[][] => {
  const last = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
  const weeks: Date[][] = [];
  for (let day = weekStartOf(startOfMonth(month)); !isAfter(day, last);) {
    const week: Date[] = [];
    for (let i = 0; i < 7; i++, day = addDays(day, 1)) week.push(day);
    weeks.push(week);
  }
  return weeks;
};

/** How a day in the picker looks: today blue, days after `max` (default today) disabled, other months dimmed. */
export type DayTone = "today" | "future" | "outside" | "plain";

export const dayTone = (day: Date, month: Date, today: Date, max: Date = today): DayTone => {
  if (isAfter(day, startOfDay(max))) return "future";
  if (isSameDay(day, today)) return "today";
  if (!isSameMonth(day, month)) return "outside";
  return "plain";
};

/** How many years the year grid shows at once: 4 rows of 3 */
export const YEARS_PER_PAGE = 12;

/** The years on the page whose last year is `end`, oldest first. */
export const yearPage = (end: number): number[] =>
  Array.from({ length: YEARS_PER_PAGE }, (_, i) => end - YEARS_PER_PAGE + 1 + i);

/** The last year of the page holding `year`; pages count back in twelves from `thisYear`. */
export const pageEndFor = (year: number, thisYear: number) =>
  thisYear - Math.floor((thisYear - year) / YEARS_PER_PAGE) * YEARS_PER_PAGE;

/** The oldest year the picker offers: a full first page back, or the oldest data's year if older. */
export const firstYear = (thisYear: number, oldest?: number) =>
  Math.min(thisYear - YEARS_PER_PAGE + 1, oldest ?? thisYear);

/** Whether a month (0-based) starts after the month holding `max`, so it can't be picked. */
export const monthIsFuture = (year: number, month: number, max: Date) =>
  year * 12 + month > max.getFullYear() * 12 + max.getMonth();

/**
 * The day picked when the calendar moves to `month`: its 1st, so browsing to January 2022 means
 * January 2022, or `max` (today) itself when back in its month.
 */
export const monthPick = (month: Date, max: Date) =>
  isSameMonth(month, max) ? startOfDay(max) : startOfMonth(month);
