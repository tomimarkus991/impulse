import { isOutcome, outcomeText } from "../workout/eventOutcome";
import { formatPause } from "../workout/pauseSummary";
import { formatKm } from "../workout/run";
import { addDays, format, isSameMonth, isSameWeek, startOfMonth, startOfWeek } from "date-fns";

// Explicit, so the helpers don't depend on the app-wide date-fns defaults (tests don't set them)
const WEEK_STARTS_ON = 1;

/** Monday of the week that holds `date`. */
export const weekStartOf = (date: Date) => startOfWeek(date, { weekStartsOn: WEEK_STARTS_ON });

/** The seven days of the week that holds `date`, Monday to Sunday. */
export const weekDays = (date: Date): Date[] => {
  const start = weekStartOf(date);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
};

/**
 * The month a week opens on in the month view: today's month when the week holds today
 * (30 Nov – 6 Dec on 1 Dec → December), otherwise the month of its Thursday, which holds most of it.
 */
export const monthOfWeek = (date: Date, today: Date) =>
  startOfMonth(
    isSameWeek(date, today, { weekStartsOn: WEEK_STARTS_ON })
      ? today
      : addDays(weekStartOf(date), 3)
  );

/**
 * The week the month strip jumps to in the week view: today's week for this month, otherwise the
 * month's first week whose Thursday is in it, so the header's month (monthOfWeek) matches the pick.
 */
export const weekForMonth = (month: Date, today: Date) =>
  weekStartOf(isSameMonth(month, today) ? today : addDays(startOfMonth(month), 3));

export type MonthChip = { kind: "year"; year: number } | { kind: "month"; month: Date };

/**
 * The month strip: `before` months back to `after` ahead of `center`, with a year chip before each
 * January (and before the first month, so the strip always says which year it starts in).
 */
export const monthChips = (center: Date, before: number, after: number): MonthChip[] => {
  const out: MonthChip[] = [];
  const first = startOfMonth(center);
  for (let i = -before; i <= after; i++) {
    const month = new Date(first.getFullYear(), first.getMonth() + i, 1);
    if (i === -before || month.getMonth() === 0)
      out.push({ kind: "year", year: month.getFullYear() });
    out.push({ kind: "month", month });
  }
  return out;
};

/** Header title for a week: "1–7 Dec", or "29 Dec – 4 Jan" when it spans two months. */
export const weekTitle = (date: Date) => {
  const [first, , , , , , last] = weekDays(date);
  if (isSameMonth(first, last)) return `${format(first, "d")}–${format(last, "d MMM")}`;
  return `${format(first, "d MMM")} – ${format(last, "d MMM")}`;
};

/**
 * Minutes a finished session took (at least 1), less any time it was paused, or null when either
 * time is missing. Rounded to the nearest minute, as the finish page's "2 h 28 min" is, so 2:27:58
 * trained reads 148 on both.
 */
export const workoutMinutes = (
  startedAt: string | null,
  finishedAt: string | null,
  pausedMs = 0
) =>
  startedAt && finishedAt
    ? Math.max(1, Math.round((Date.parse(finishedAt) - pausedMs - Date.parse(startedAt)) / 60_000))
    : null;

/**
 * A finished app workout's clock span on its event sheet, "13:03–15:43", and the time paused in
 * it, "13:03–15:43 · paused 11 min": the span holds the pause, while the minutes elsewhere
 * (workoutMinutes, the finish page) leave it out.
 */
export const workoutSpan = (startedAt: string, finishedAt: string, pausedMs = 0) =>
  [
    `${format(new Date(startedAt), "HH:mm")}–${format(new Date(finishedAt), "HH:mm")}`,
    pausedMs >= 60_000 ? `paused ${formatPause(pausedMs)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

/** The grey line under an event card's title in the week view, or null for nothing. */
export const eventSubline = ({
  status,
  minutes,
  exerciseCount,
  note = null,
  distanceM = null,
  startedAt = null,
}: {
  status: string | undefined;
  minutes: number | null;
  /** Metres run or ridden, shown before the time: "✓ Done · 5.2 km · 26 min" */
  distanceM?: number | null;
  exerciseCount: number | null;
  /**
   * When a workout logged live in the app started, shown first: "✓ Done · 18:30 · 52 min", or
   * "In progress · since 18:30" while it runs
   */
  startedAt?: string | null;
  /** The outcome's note, e.g. why you didn't train */
  note?: string | null;
}) => {
  if (status === "finished") {
    const parts = [
      "✓ Done",
      startedAt ? format(new Date(startedAt), "HH:mm") : null,
      distanceM ? `${formatKm(distanceM)} km` : null,
      minutes != null ? `${minutes} min` : null,
    ];
    return parts.filter(Boolean).join(" · ");
  }
  if (status === "active")
    return startedAt
      ? `In progress · since ${format(new Date(startedAt), "HH:mm")}`
      : "In progress";
  // The card draws a sick or injured icon before this (outcomeIcon)
  if (isOutcome(status)) return outcomeText(status, note);
  if (!exerciseCount) return null;
  return `${exerciseCount} ${exerciseCount === 1 ? "exercise" : "exercises"}`;
};
