import type { IconName } from "../components/ui/Icon";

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
  | "firstStart"
  | "waterHold";

/**
 * Tutorial dots: a blinking yellow dot beside a control (TutorialDot) until it is tapped once.
 * They share the hints' seen list, so Reset hints brings them back.
 */
export type TutorialDotId = "rpeAim";

/** A hint's copy, and the icon in its bubble's header */
export type HintText = { title: string; body: string; icon: IconName };

export const HINTS: Record<HintId, HintText> = {
  reserve: {
    title: "How much was left?",
    body: "Tap how many more reps (or seconds) you could have done. Most working sets end with 1–3 left. It shows on the set after, tap it to change.",
    icon: "battery",
  },
  rest: {
    title: "Rest between sets",
    body: "It starts after a set. −30 s and +30 s change it, Skip ends it.",
    icon: "timer",
  },
  steps: {
    title: "How much − / + changes",
    body: "Pick the step here, e.g. 5 s or 15 s.",
    icon: "step",
  },
  effort: {
    title: "We guessed {n}",
    body: "Your sets ended with about {left} more reps in you, from the “left” you tapped after each one. Tap another number if the whole workout felt different.",
    icon: "flame",
  },
  badge: {
    title: "Your first badge",
    body: "Badges run Beginner to Elite. Harder steps, more reps, longer holds or more kg, and steady training unlock more.",
    icon: "trophy",
  },
  balance: {
    title: "Push vs pull balance",
    body: "Sets this week. Aim for at least as much pull as push to keep shoulders healthy.",
    icon: "stats",
  },
  next: {
    title: "Next workout",
    body: "The group furthest behind its weekly sets, skipping any trained in the last 2 days. Start begins a workout with these exercises added.",
    icon: "calendar",
  },
  achievements: {
    title: "Achievements are in Body",
    body: "Badges for moves, strength and streaks, next to your streak and weigh-ins.",
    icon: "star",
  },
  changeStep: {
    title: "Change step",
    body: "Swap to an easier or harder step of this move, for this workout only.",
    icon: "step",
  },
  fromCode: {
    title: "Add from code",
    body: "Paste a code a friend shared to copy their workout.",
    icon: "download",
  },
  readiness: {
    title: "How do you feel?",
    body: "Tired or Wrecked offers a lighter version of today's workout.",
    icon: "bolt",
  },
  firstStart: {
    title: "Ready to go",
    body: "Start when you're set up. Tick each set as you finish it.",
    icon: "barbell",
  },
  waterHold: {
    title: "Hold for more",
    body: "Press and hold the water row to see today's glasses, add another amount or undo one.",
    icon: "water",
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
