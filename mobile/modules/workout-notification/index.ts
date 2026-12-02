import { requireOptionalNativeModule } from "expo";

type WorkoutNotificationNative = {
  showWorkout(title: string, startedAtMs: number, url: string): void;
  showRest(title: string, body: string, endsAtMs: number, startedAtMs: number, url: string): void;
  hide(): void;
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
