/**
 * The feature hints (roadmap 9 ②): one coach mark per control a new user can't read yet, shown
 * once, when the control first matters. The copy lives here so it is checked in one place.
 * `{chip}` and `{n}` are filled in where the hint shows (fillHint).
 */
export type HintId =
  | "reserve"
  | "rest"
  | "steps"
  | "effort"
  | "badge"
  | "balance"
  | "next"
  | "achievements"
  | "changeStep"
  | "fromCode"
  | "readiness"
  | "firstStart";

export type HintText = { title: string; body: string };

export const HINTS: Record<HintId, HintText> = {
  reserve: {
    title: "“{chip}” = what you had left",
    body: "How many more reps (or seconds) you could have done. Most working sets end with 1–3 left. Tap to change.",
  },
  rest: {
    title: "Rest between sets",
    body: "It starts after a set. −30 s and +30 s change it, Skip ends it.",
  },
  steps: {
    title: "How much − / + changes",
    body: "Pick the step here, e.g. 5 s or 15 s.",
  },
  effort: {
    title: "We guessed {n}",
    body: "From your “left” answers. Tap a number if it felt different.",
  },
  badge: {
    title: "Your first badge",
    body: "Badges run Beginner to Elite. Harder steps, more reps, longer holds or more kg, and steady training unlock more.",
  },
  balance: {
    title: "Push vs pull balance",
    body: "Sets this week. Aim for at least as much pull as push to keep shoulders healthy.",
  },
  next: {
    title: "Next workout",
    body: "The group furthest behind its weekly sets, skipping any trained in the last 2 days. Start begins a workout with these exercises added.",
  },
  achievements: {
    title: "Achievements",
    body: "Badges for moves, strength, streaks and smart training, plus goals you set.",
  },
  changeStep: {
    title: "Change step",
    body: "Swap to an easier or harder step of this move, for this workout only.",
  },
  fromCode: {
    title: "Add from code",
    body: "Paste a code a friend shared to copy their workout.",
  },
  readiness: {
    title: "How do you feel?",
    body: "Tired or Wrecked offers a lighter version of today's workout.",
  },
  firstStart: {
    title: "Ready to go",
    body: "Start when you're set up. Tick each set as you finish it; swipe a set left to skip it.",
  },
};

/** The Progress tour's steps, in order; every step but the last closes with "Next" */
export const PROGRESS_TOUR = [
  "balance",
  "next",
  "achievements",
] as const satisfies readonly HintId[];

/** Fills `{name}` placeholders: fillHint("We guessed {n}", { n: 9 }) is "We guessed 9" */
export const fillHint = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (whole, name: string) =>
    Object.hasOwn(values, name) ? String(values[name]) : whole
  );
