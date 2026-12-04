/**
 * What happened on a calendar day that wasn't a finished workout. Stored as a workout row on the
 * event with one of these statuses (no sets), like "didn't train" always was.
 */
export type Outcome = "cancelled" | "sick" | "rested" | "didnt_rest";

const TEXT: Record<Outcome, string> = {
  cancelled: "Didn't train",
  sick: "Sick",
  rested: "Rested",
  didnt_rest: "Didn't rest",
};

export const isOutcome = (status: string | undefined): status is Outcome =>
  status != null && status in TEXT;

/**
 * The plan didn't happen, so the event is struck through: a skipped or sick training day, or a
 * rest day you trained on. Sick on a rest day still means you rested.
 */
export const isMissed = (status: string | undefined, rest: boolean) =>
  status === "cancelled" || status === "didnt_rest" || (status === "sick" && !rest);

/** The short reason under a month-view pill, or null. */
export const outcomeTag = (status: string | undefined) =>
  status === "sick" ? "sick" : status === "didnt_rest" ? "trained" : null;

/** "Didn't train · knee pain": the outcome with its note, for the week card and the event sheet. */
export const outcomeText = (status: Outcome, note: string | null | undefined) =>
  note?.trim() ? `${TEXT[status]} · ${note.trim()}` : TEXT[status];
