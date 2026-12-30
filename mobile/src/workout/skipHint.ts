/**
 * The swipe-to-skip hint (roadmap 9 ③): which set row gets it, and in which workouts it shows. It
 * runs in at most 3 workouts and stops early on a swipe-skip or ✕; 30 days after it stopped it shows
 * in one more workout, unless a set was skipped by swipe in another workout since.
 */
import { addDays } from "date-fns";
import { isActivity } from "./activityClock";

export type SkipHintState = {
  /** Workout ids the hint showed in during the first run, at most 3 */
  shownIn: string[];
  /** ISO time the first run stopped */
  stoppedAt: string | null;
  /** Workout id the first run stopped in */
  stoppedIn: string | null;
  /** A set was skipped by swipe in a workout other than `stoppedIn`: no reminder */
  swipedLater: boolean;
  /** Workout id the reminder showed in */
  reminderIn: string | null;
  /** The reminder ended by a swipe-skip or ✕ */
  reminderDone: boolean;
};

export type SkipHintPhase = "first" | "reminder" | null;

export const FIRST_RUN_WORKOUTS = 3;
export const REMINDER_AFTER_DAYS = 30;

export const EMPTY_SKIP_HINT: SkipHintState = {
  shownIn: [],
  stoppedAt: null,
  stoppedIn: null,
  swipedLater: false,
  reminderIn: null,
  reminderDone: false,
};

const text = (v: unknown) => (typeof v === "string" ? v : null);

/** A missing or broken value reads as the empty state, a wrong field as its default */
export const parseSkipHint = (raw: string | null): SkipHintState => {
  try {
    const v: unknown = JSON.parse(raw ?? "null");
    if (!v || typeof v !== "object" || Array.isArray(v)) return EMPTY_SKIP_HINT;
    const o = v as Record<string, unknown>;
    return {
      shownIn: Array.isArray(o.shownIn)
        ? o.shownIn
            .filter((id): id is string => typeof id === "string")
            .slice(0, FIRST_RUN_WORKOUTS)
        : [],
      stoppedAt: text(o.stoppedAt),
      stoppedIn: text(o.stoppedIn),
      swipedLater: o.swipedLater === true,
      reminderIn: text(o.reminderIn),
      reminderDone: o.reminderDone === true,
    };
  } catch {
    return EMPTY_SKIP_HINT;
  }
};

/** Worked out once, when the workout opens */
export const skipHintPhase = (s: SkipHintState, workoutId: string, now: Date): SkipHintPhase => {
  if (s.stoppedAt == null)
    return s.shownIn.length < FIRST_RUN_WORKOUTS || s.shownIn.includes(workoutId) ? "first" : null;
  const due = addDays(new Date(s.stoppedAt), REMINDER_AFTER_DAYS) <= now;
  return due &&
    !s.swipedLater &&
    !s.reminderDone &&
    workoutId !== s.stoppedIn &&
    (s.reminderIn == null || s.reminderIn === workoutId)
    ? "reminder"
    : null;
};

/** The caption showed. The 3rd workout of the first run stops it, but its caption stays */
export const markShown = (
  s: SkipHintState,
  phase: SkipHintPhase,
  workoutId: string,
  now: Date
): SkipHintState => {
  if (phase === "reminder") return { ...s, reminderIn: workoutId };
  if (phase !== "first" || s.shownIn.includes(workoutId)) return s;
  const shownIn = [...s.shownIn, workoutId];
  return shownIn.length >= FIRST_RUN_WORKOUTS && s.stoppedAt == null
    ? { ...s, shownIn, stoppedAt: now.toISOString(), stoppedIn: workoutId }
    : { ...s, shownIn };
};

/** ✕ or a swipe-skip. Once the 3rd workout has stopped the first run, the reminder stays */
export const markStopped = (
  s: SkipHintState,
  phase: SkipHintPhase,
  workoutId: string,
  now: Date
): SkipHintState => {
  if (phase === "reminder") return { ...s, reminderDone: true };
  if (phase !== "first" || s.stoppedAt != null) return s;
  return { ...s, stoppedAt: now.toISOString(), stoppedIn: workoutId };
};

/** Every set skipped by swipe on a workout in progress, hint showing or not */
export const markSwipeSkip = (
  s: SkipHintState,
  phase: SkipHintPhase,
  workoutId: string,
  now: Date
): SkipHintState => {
  const later = s.stoppedIn != null && workoutId !== s.stoppedIn ? { ...s, swipedLater: true } : s;
  return markStopped(later, phase, workoutId, now);
};

/** The set row the hint sits on */
export type HintRow = { weId: string; rowIndex: number };

/** What the workout screen hands a card for the hint row (see ExerciseCard's `skipHint`) */
export type SkipHintTarget = HintRow & {
  /** Slide the row open once to show Skip, then back (once per workout, never with Reduce Motion) */
  peek: boolean;
  onPeeked: () => void;
  onClose: () => void;
};

export type HintMember = {
  id: string;
  status: string;
  kind: string;
  timed: boolean;
  /** Logged and skipped sets, warm-ups included */
  sets: { skipped: boolean }[];
  /** The card's rows for it: exerciseRows(sets, ghosts).length */
  rows: number;
  /** Locked behind a spot warm-up: its swipe asks to skip the warm-up instead */
  locked: boolean;
};

/** One card on the workout screen, its members in lane order */
export type HintCard = {
  members: HintMember[];
  /** Collapsed, or in a folded section: no rows on screen */
  hidden: boolean;
};

/**
 * The first row on screen a swipe can skip, once any set is logged: the next open row of an
 * exercise that is shown, not locked and not skipped. A lone duration or distance exercise shows a
 * clock in place of rows (a superset keeps its rows).
 */
export const hintRow = (cards: HintCard[]): HintRow | null => {
  if (!cards.some(c => c.members.some(m => m.sets.some(s => !s.skipped)))) return null;
  for (const card of cards) {
    if (card.hidden) continue;
    const [first] = card.members;
    if (card.members.length === 1 && isActivity(first.kind, first.timed)) continue;
    for (const m of card.members) {
      if (m.locked || m.status === "skipped") continue;
      if (m.sets.length < m.rows) return { weId: m.id, rowIndex: m.sets.length };
    }
  }
  return null;
};
