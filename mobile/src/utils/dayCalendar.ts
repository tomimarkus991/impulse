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
