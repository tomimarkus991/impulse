import { format } from "date-fns";
import { formatClock } from "./formatClock";
import { activeMs, clockStartMs, WorkoutTiming } from "./pause";

/** What the ongoing Android notification should show right now. */
export type Ongoing =
  | { kind: "hide" }
  | { kind: "workout"; title: string; startedAtMs: number; url: string }
  | { kind: "paused"; title: string; text: string; startedAtMs: number; url: string }
  | {
      kind: "rest";
      title: string;
      body: string;
      endsAtMs: number;
      startedAtMs: number;
      url: string;
    };

/**
 * The workout clock while a workout is active, the rest countdown while resting, nothing otherwise.
 * A rest that has already run out shows the workout clock (the watcher clears it a moment later).
 * A paused workout shows the time trained so far, standing still. The clocks count from the start
 * moved later by any time paused, so they show the time trained rather than the time since start.
 */
export const ongoingFor = (
  active: ({ id: string } & Omit<WorkoutTiming, "finishedAt">) | null,
  title: string,
  timer: { endsAt: string; body?: string } | null,
  url: string,
  now: number
): Ongoing => {
  if (!active) return { kind: "hide" };
  const startedAtMs = clockStartMs(active);
  if (active.pausedAt) {
    // Set once on pause, so it names when the pause began rather than counting it
    const since = format(new Date(active.pausedAt), "HH:mm");
    const trained = formatClock(activeMs({ ...active, finishedAt: null }, now));
    const text = `Paused since ${since} · ${trained} trained`;
    return { kind: "paused", title, text, startedAtMs, url };
  }
  const endsAtMs = timer ? Date.parse(timer.endsAt) : 0;
  if (timer && endsAtMs > now) {
    return { kind: "rest", title, body: timer.body ?? "", endsAtMs, startedAtMs, url };
  }
  return { kind: "workout", title, startedAtMs, url };
};
