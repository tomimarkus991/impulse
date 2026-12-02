import { requireOptionalNativeModule } from "expo";

type WorkoutNotificationNative = {
  showWorkout(title: string, startedAtMs: number, url: string): void;
  showRest(title: string, body: string, endsAtMs: number, startedAtMs: number, url: string): void;
  hide(): void;
  scheduleRestSound(atMs: number): void;
  cancelRestSound(): void;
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

export const hideWorkoutNotification = () => native?.hide();

/** True where the native module plays the rest beeps itself (Android dev and release builds). */
export const hasNativeRestSound = native != null;

/** Plays the rest countdown sound at `atMs`, also with the app in the background; one at a time. */
export const scheduleRestSound = (atMs: number) => native?.scheduleRestSound(atMs);

export const cancelRestSound = () => native?.cancelRestSound();
