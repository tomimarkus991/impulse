import { MIN_REST_SEC } from "./vsLast";
import { parseWeGuardrail } from "./guardrails/actionJson";

type RestItem = {
  id: string;
  position: number;
  section: string;
  supersetGroup: string | null;
  restSec: number | null;
  status?: string;
  /** Rows on the card (planned + extra); members without a row in a round sit it out */
  rows?: number;
};

export type AfterConfirm =
  | { kind: "timer"; seconds: number }
  | { kind: "next"; workoutExerciseId: string }
  | { kind: "none" };

/**
 * What confirming row `round` of `id` triggers: rest, the next superset member, or nothing.
 * A superset rests only after the last member that still has a row in this round, using the
 * group's last member's rest (where the template keeps it). A warm-up set (`warmupSet`) leads
 * straight into the next set, so it triggers nothing.
 */
export const afterConfirm = (
  exercises: RestItem[],
  id: string,
  round = 0,
  warmupSet = false
): AfterConfirm => {
  const current = exercises.find(e => e.id === id);
  // Warm-ups have no rest; one saved before that rule may still carry a rest
  if (!current || current.section === "warmup" || warmupSet) return { kind: "none" };

  let rest = current.restSec;
  if (current.supersetGroup) {
    const group = exercises
      .filter(e => e.supersetGroup === current.supersetGroup && e.section === current.section)
      .sort((a, b) => a.position - b.position);
    const index = group.findIndex(e => e.id === id);
    const next = group
      .slice(index + 1)
      .find(e => e.status !== "skipped" && (e.rows ?? Infinity) > round);
    if (next) return { kind: "next", workoutExerciseId: next.id };
    // The template keeps the group's rest on its last member, even when that one is skipped
    rest = group.at(-1)?.restSec ?? current.restSec;
  }
  return rest ? { kind: "timer", seconds: rest } : { kind: "none" };
};

export const remainingSec = (endsAt: string, now: Date) =>
  Math.max(0, Math.ceil((Date.parse(endsAt) - now.getTime()) / 1000));

/** Moves the end by `seconds` (negative shortens); never earlier than now. */
export const extendEndsAt = (endsAt: string, now: Date, seconds: number) => {
  const from = Math.max(Date.parse(endsAt), now.getTime());
  return new Date(Math.max(now.getTime(), from + seconds * 1000)).toISOString();
};

/** A rest timer's times, as the store keeps them; older stored timers have no startedAt. */
type RestSpan = { startedAt?: string; endsAt: string; totalSec?: number };

/**
 * Seconds a rest timer ran: its full length (with any ±30 s) when it reached the end, or the time
 * until `endedAt` when it was skipped. Null under MIN_REST_SEC or when its start is unknown.
 */
export const restedSec = (timer: RestSpan, endedAt: Date) => {
  const end = Date.parse(timer.endsAt);
  const start = timer.startedAt
    ? Date.parse(timer.startedAt)
    : timer.totalSec != null
      ? end - timer.totalSec * 1000
      : NaN;
  if (isNaN(start)) return null;
  const sec = Math.round((Math.min(end, endedAt.getTime()) - start) / 1000);
  return sec >= MIN_REST_SEC ? sec : null;
};

/** A finished or skipped rest, kept until the next set is confirmed. */
export type LastRest = {
  workoutExerciseId: string;
  sec: number;
  /** Missing on rests kept before it was saved */
  startedAt?: string;
};

/**
 * Where a Rest tap's timer starts: a rest already running, or one that ended with no set after it,
 * goes on, so resting longer counts the whole time. Otherwise now.
 */
export const restStart = (
  running: { startedAt?: string } | null,
  last: LastRest | null,
  now: Date
) => {
  if (running?.startedAt) return running.startedAt;
  if (last?.startedAt) return last.startedAt;
  if (last) return new Date(now.getTime() - last.sec * 1000).toISOString();
  return now.toISOString();
};

/**
 * The rest that belongs to a set of `id` being confirmed: the last rest when that exercise started
 * it, or (for a superset, which rests after the round) any member of the same group did.
 */
export const restForSet = (
  last: LastRest | null,
  id: string,
  exercises: Pick<RestItem, "id" | "section" | "supersetGroup">[]
) => {
  if (!last) return null;
  if (last.workoutExerciseId === id) return last.sec;
  const current = exercises.find(e => e.id === id);
  const starter = exercises.find(e => e.id === last.workoutExerciseId);
  return current?.supersetGroup &&
    starter?.supersetGroup === current.supersetGroup &&
    starter.section === current.section
    ? last.sec
    : null;
};

/** A Rest tap's length when that exercise has no rest of its own */
export const MANUAL_REST_SEC = 90;

/**
 * The rest the header's Rest button starts, for a rest that no logged set started (after a skip,
 * or for another minute). It belongs to the last card, in workout order, where something was
 * done or skipped, with that card's rest: a superset's sits on its last member. Warm-up sets
 * don't count, nor a skip a guardrail made at the start (nothing was done, so no rest is due).
 * Null before anything was done.
 */
export const manualRest = (
  cards: {
    id: string;
    status: string;
    restSec: number | null;
    sets: { warmup: boolean }[];
    guardrail?: string | null;
  }[][]
) => {
  const userSkip = (e: { status: string; guardrail?: string | null }) => {
    if (e.status !== "skipped") return false;
    const g = parseWeGuardrail(e.guardrail ?? null);
    return !g?.skipped || g.undone;
  };
  for (let i = cards.length - 1; i >= 0; i--) {
    const card = cards[i];
    if (!card.some(e => userSkip(e) || e.sets.some(s => !s.warmup))) continue;
    const last = card.at(-1)!;
    return {
      cardIndex: i,
      workoutExerciseId: last.id,
      seconds: last.restSec || card.find(e => e.restSec)?.restSec || MANUAL_REST_SEC,
    };
  }
  return null;
};
