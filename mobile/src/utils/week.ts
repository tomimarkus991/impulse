import { addDays, differenceInMinutes, format, isSameMonth, startOfWeek } from "date-fns";

// Explicit, so the helpers don't depend on the app-wide date-fns defaults (tests don't set them)
const WEEK_STARTS_ON = 1;

/** Monday of the week that holds `date`. */
export const weekStartOf = (date: Date) => startOfWeek(date, { weekStartsOn: WEEK_STARTS_ON });

/** The seven days of the week that holds `date`, Monday to Sunday. */
export const weekDays = (date: Date): Date[] => {
  const start = weekStartOf(date);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
};

/** Header title for a week: "1–7 Dec", or "29 Dec – 4 Jan" when it spans two months. */
export const weekTitle = (date: Date) => {
  const [first, , , , , , last] = weekDays(date);
  if (isSameMonth(first, last)) return `${format(first, "d")}–${format(last, "d MMM")}`;
  return `${format(first, "d MMM")} – ${format(last, "d MMM")}`;
};

/** Whole minutes a finished session took (at least 1), or null when either time is missing. */
export const workoutMinutes = (startedAt: string | null, finishedAt: string | null) =>
  startedAt && finishedAt
    ? Math.max(1, differenceInMinutes(new Date(finishedAt), new Date(startedAt)))
    : null;

/** The grey line under an event card's title in the week view, or null for nothing. */
export const eventSubline = ({
  status,
  minutes,
  exerciseCount,
}: {
  status: string | undefined;
  minutes: number | null;
  exerciseCount: number | null;
}) => {
  if (status === "finished") return minutes != null ? `✓ Done · ${minutes} min` : "✓ Done";
  if (status === "cancelled") return "Didn't train";
  if (!exerciseCount) return null;
  return `${exerciseCount} ${exerciseCount === 1 ? "exercise" : "exercises"}`;
};
