import type { OverlayBubble } from "../../modules/workout-notification";
import { clockStartMs } from "./pause";

export const OVERLAY_PREF_KEY = "workout.overlayBubble";

/** "on"/"off" once chosen; null until the first workout asks. Re-asking is OverlaySnooze's job. */
export type OverlayPref = "on" | "off" | null;

export const parseOverlayPref = (raw: string | null): OverlayPref =>
  raw === "on" || raw === "off" ? raw : null;

export const OVERLAY_SNOOZE_KEY = "workout.overlayBubble.snooze";

/** Days until the next ask after each "Not now": 3, 5, 7, 10, then every 14. */
export const SNOOZE_DAYS = [3, 5, 7, 10, 14];

/** How many times the ask was put off, and when it may ask again. */
export type OverlaySnooze = { count: number; until: string };

export const parseOverlaySnooze = (raw: string | null): OverlaySnooze | null => {
  try {
    const s = raw ? JSON.parse(raw) : null;
    return typeof s?.count === "number" && typeof s?.until === "string" ? s : null;
  } catch {
    return null;
  }
};

/** The snooze after one more "Not now". */
export const nextOverlaySnooze = (snooze: OverlaySnooze | null, now: Date): OverlaySnooze => {
  const count = (snooze?.count ?? 0) + 1;
  const days = SNOOZE_DAYS[Math.min(count, SNOOZE_DAYS.length) - 1];
  return { count, until: new Date(now.getTime() + days * 86_400_000).toISOString() };
};

/**
 * Ask during a workout, on phones that can show the bubble, while Android hasn't allowed it and
 * no snooze is running. Never asked (or an old "off" without a snooze) asks right away.
 */
export const shouldAskOverlay = ({
  available,
  hasActive,
  allowed,
  snooze,
  now,
}: {
  available: boolean;
  hasActive: boolean;
  allowed: boolean;
  snooze: OverlaySnooze | null;
  now: Date;
}) => available && hasActive && !allowed && (!snooze || Date.parse(snooze.until) <= now.getTime());

type Timer = { endsAt: string; body?: string; totalSec?: number } | null;

/** The bubble for the active workout, or null when it shouldn't show at all. */
export const overlayBubbleFor = ({
  active,
  enabled,
  title,
  color,
  setsRatio,
  timer,
  url,
}: {
  active: { startedAt: string; pausedAt: string | null; pausedMs: number } | null;
  /** Turned on and allowed by Android */
  enabled: boolean;
  title: string;
  color: string;
  setsRatio: number;
  timer: Timer;
  url: string;
}): OverlayBubble | null => {
  // Paused, the bubble leaves the home screen; the notification still says the workout waits
  if (!active || !enabled || active.pausedAt) return null;
  // "Next: Chin-up · set 3" → "next Chin-up" and "set 3", as in the app's own bubble
  const [restNext = "", restSet = ""] = (timer?.body ?? "")
    .replace(/^Next:\s*/, "next ")
    .split(" · ");
  return {
    title,
    color,
    startedAtMs: clockStartMs(active),
    setsRatio: Math.min(1, Math.max(0, setsRatio)),
    restEndsAtMs: timer ? Date.parse(timer.endsAt) : 0,
    restTotalSec: timer?.totalSec ?? 0,
    restNext: timer ? restNext : "",
    restSet: timer ? restSet : "",
    url,
  };
};
