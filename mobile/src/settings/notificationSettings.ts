import { Storage } from "expo-sqlite/kv-store";
import { DIGEST_HOUR, DIGEST_MINUTE, DigestTime } from "../notifications/digest";
import { WEIGH_IN_TIME, WEIGH_IN_WEEKDAYS } from "../notifications/weighInReminder";

/** `hour` and `minute` are the daily summary's time */
export type NotificationSettings = DigestTime & {
  /** The daily summary */
  enabled: boolean;
  /** "Push day still waiting · try it lighter?" on a planned day not started (notifications/lightOffer) */
  lightOffer: boolean;
  /** The offer's own time; null is Auto (usual start + 2 h, else 19:00) */
  lightOfferTime: DigestTime | null;
  /** The morning weigh-in reminder (notifications/weighInReminder) */
  weighIn: boolean;
  weighInTime: DigestTime;
  /** The weekdays it comes on, date-fns getDay numbers (0 Sunday … 6 Saturday), at least one */
  weighInDays: number[];
  /** "Pull is behind" on a day with nothing planned (notifications/nextWorkoutNudge) */
  nextWorkout: boolean;
  nextWorkoutTime: DigestTime;
};

const KEY = "settings.notifications";

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: true,
  lightOffer: true,
  lightOfferTime: null,
  weighIn: true,
  weighInTime: WEIGH_IN_TIME,
  weighInDays: [...WEIGH_IN_WEEKDAYS],
  nextWorkout: true,
  nextWorkoutTime: { hour: DIGEST_HOUR, minute: DIGEST_MINUTE },
  hour: DIGEST_HOUR,
  minute: DIGEST_MINUTE,
};

/**
 * Stored weigh-in days: unique whole weekdays 0–6, in order. None left (or not a list, as before
 * the days existed) is the default, Monday.
 */
const cleanWeighInDays = (value: unknown): number[] => {
  const days = Array.isArray(value)
    ? value.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6)
    : [];
  return days.length ? [...new Set(days)].sort((a, b) => a - b) : [...WEIGH_IN_WEEKDAYS];
};

export const getNotificationSettings = (): NotificationSettings => {
  try {
    const stored = Storage.getItemSync(KEY);
    const parsed = stored ? JSON.parse(stored) : {};
    // Before its own switch, the weigh-in came with the daily summary
    const weighIn = parsed.weighIn ?? parsed.enabled ?? true;
    const weighInDays = cleanWeighInDays(parsed.weighInDays);
    return { ...DEFAULT_NOTIFICATION_SETTINGS, ...parsed, weighIn, weighInDays };
  } catch {
    return DEFAULT_NOTIFICATION_SETTINGS;
  }
};

export const saveNotificationSettings = (settings: NotificationSettings) =>
  Storage.setItemSync(KEY, JSON.stringify(settings));
