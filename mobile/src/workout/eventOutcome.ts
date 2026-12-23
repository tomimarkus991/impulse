import type { IconName } from "../components/ui/Icon";

/**
 * What happened on a calendar day that wasn't a finished workout. Stored as a workout row on the
 * event with one of these statuses (no sets), like "didn't train" always was.
 */
export type Outcome = "cancelled" | "sick" | "injured" | "rested" | "didnt_rest";

const TEXT: Record<Outcome, string> = {
  cancelled: "Didn't train",
  sick: "Sick",
  injured: "Injured",
  rested: "Rested",
  didnt_rest: "Didn't rest",
};

export const isOutcome = (status: string | undefined): status is Outcome =>
  status != null && status in TEXT;

/**
 * Sick or injured on a training day means it didn't happen; on a rest day you still rested. A
 * training day whose event `ended` with nothing saved on it didn't happen either.
 */
export const isMissed = (status: string | undefined, rest: boolean, ended = false) =>
  status === "cancelled" ||
  status === "didnt_rest" ||
  ((status === "sick" || status === "injured") && !rest) ||
  (status === undefined && ended && !rest);

/**
 * A routine's event that ended before today: its day is over, so with no workout or outcome on it
 * the calendar shows it as missed. Today's events still have the rest of the day.
 */
export const endedBeforeToday = (event: { end: string }, hasRoutine: boolean, now: Date) =>
  hasRoutine &&
  Date.parse(event.end) <= new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

/** The icon on the day sheet button and next to the calendar pill. */
export const outcomeIcon = (status: string | undefined): IconName | null =>
  status === "sick" ? "thermometer" : status === "injured" ? "bandage" : null;

/** The short reason under a month-view pill, or null; sick and injured show their icon instead. */
export const outcomeTag = (status: string | undefined) =>
  status === "didnt_rest" ? "trained" : null;

/** "Didn't train · knee pain": the outcome with its note, for the week card and the event sheet. */
export const outcomeText = (status: Outcome, note: string | null | undefined) =>
  note?.trim() ? `${TEXT[status]} · ${note.trim()}` : TEXT[status];
