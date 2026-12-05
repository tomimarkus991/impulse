import { requireOptionalNativeModule } from "expo";

type WorkoutNotificationNative = {
  showWorkout(title: string, startedAtMs: number, url: string): void;
  showRest(title: string, body: string, endsAtMs: number, startedAtMs: number, url: string): void;
  /** Absent from builds made before pausing; see showPausedNotification */
  showPaused?(title: string, text: string, url: string): void;
  hide(): void;
  /** Absent from builds made before it; the media volume step, 0 when muted */
  mediaVolume?(): number;
  scheduleRestSound(atMs: number): void;
  cancelRestSound(): void;
  canDrawOverlays(): boolean;
  openOverlaySettings(): void;
  setBubble(state: OverlayBubble): void;
  stopBubble(): void;
};

/** What the bubble over other apps shows; it ticks the clock and countdown itself. */
export type OverlayBubble = {
  title: string;
  color: string;
  startedAtMs: number;
  /** Sets done over planned, 0–1 */
  setsRatio: number;
  /** 0 when not resting */
  restEndsAtMs: number;
  restTotalSec: number;
  /** "next Chin-up" */
  restNext: string;
  /** "set 3" */
  restSet: string;
  url: string;
};

// Android only; on iOS (and in Expo Go, which lacks the module) every call does nothing
const native = requireOptionalNativeModule<WorkoutNotificationNative>("WorkoutNotification");

/** The ongoing notification with the workout clock counting up from `startedAtMs`. */
export const showWorkoutNotification = (title: string, startedAtMs: number, url: string) =>
  native?.showWorkout(title, startedAtMs, url);

/** The same notification counting down to `endsAtMs`; it returns to the workout clock at 0. */
export const showRestNotification = (
  title: string,
  body: string,
  endsAtMs: number,
  startedAtMs: number,
  url: string
) => native?.showRest(title, body, endsAtMs, startedAtMs, url);

/**
 * The notification of a paused workout: `text` ("Paused · 23:41") and no clock. A build made
 * before pausing lacks it and keeps showing the clock, now counting from `startedAtMs`.
 */
export const showPausedNotification = (
  title: string,
  text: string,
  startedAtMs: number,
  url: string
) =>
  native?.showPaused
    ? native.showPaused(title, text, url)
    : native?.showWorkout(title, startedAtMs, url);

export const hideWorkoutNotification = () => native?.hide();

/** True where the native module plays the rest beeps itself (Android dev and release builds). */
export const hasNativeRestSound = native != null;

/** Plays the rest countdown sound at `atMs`, also with the app in the background; one at a time. */
export const scheduleRestSound = (atMs: number) => native?.scheduleRestSound(atMs);

export const cancelRestSound = () => native?.cancelRestSound();

/** True when the media volume (which the rest beeps play on) is at 0; false where it can't tell. */
export const isMediaMuted = () => native?.mediaVolume?.() === 0;

/** True where the workout bubble can float over other apps (Android builds with the module). */
export const hasOverlayBubble = native != null;

/** Whether Android allows the app to draw over other apps. */
export const canDrawOverlays = () => native?.canDrawOverlays() ?? false;

/** Android's "Display over other apps" page for this app. */
export const openOverlaySettings = () => native?.openOverlaySettings();

/** Shows (or updates) the bubble; it appears whenever the app is in the background. */
export const setOverlayBubble = (state: OverlayBubble) => native?.setBubble(state);

export const stopOverlayBubble = () => native?.stopBubble();
