/** What the ongoing Android notification should show right now. */
export type Ongoing =
  | { kind: "hide" }
  | { kind: "workout"; title: string; startedAtMs: number; url: string }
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
 */
export const ongoingFor = (
  active: { id: string; startedAt: string } | null,
  title: string,
  timer: { endsAt: string; body?: string } | null,
  url: string,
  now: number
): Ongoing => {
  if (!active) return { kind: "hide" };
  const startedAtMs = Date.parse(active.startedAt);
  const endsAtMs = timer ? Date.parse(timer.endsAt) : 0;
  if (timer && endsAtMs > now) {
    return { kind: "rest", title, body: timer.body ?? "", endsAtMs, startedAtMs, url };
  }
  return { kind: "workout", title, startedAtMs, url };
};
