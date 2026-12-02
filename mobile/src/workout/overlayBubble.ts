import type { OverlayBubble } from "../../modules/workout-notification";

export const OVERLAY_PREF_KEY = "workout.overlayBubble";

/** "on"/"off" once chosen; null until the first workout asks. */
export type OverlayPref = "on" | "off" | null;

export const parseOverlayPref = (raw: string | null): OverlayPref =>
  raw === "on" || raw === "off" ? raw : null;

/** Ask once, at the first workout, on phones that can show the bubble. */
export const shouldAskOverlay = (pref: OverlayPref, hasActive: boolean, available: boolean) =>
  available && hasActive && pref === null;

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
  active: { startedAt: string } | null;
  /** Turned on and allowed by Android */
  enabled: boolean;
  title: string;
  color: string;
  setsRatio: number;
  timer: Timer;
  url: string;
}): OverlayBubble | null => {
  if (!active || !enabled) return null;
  // "Next: Chin-up · set 3" → "next Chin-up" and "set 3", as in the app's own bubble
  const [restNext = "", restSet = ""] = (timer?.body ?? "")
    .replace(/^Next:\s*/, "next ")
    .split(" · ");
  return {
    title,
    color,
    startedAtMs: Date.parse(active.startedAt),
    setsRatio: Math.min(1, Math.max(0, setsRatio)),
    restEndsAtMs: timer ? Date.parse(timer.endsAt) : 0,
    restTotalSec: timer?.totalSec ?? 0,
    restNext: timer ? restNext : "",
    restSet: timer ? restSet : "",
    url,
  };
};
