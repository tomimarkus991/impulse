/** Rest for a newly added work exercise: three minutes. Warm-ups and runs get none. */
export const DEFAULT_REST_SEC = 180;

/** The rest wheel: whole minutes up to 10, seconds in 5 s steps. */
export const REST_WHEEL = { maxMinutes: 10, step: 5, maxSeconds: 55 } as const;

/** Stored rest as the wheel shows it: nearest 5 s, at most 10:55; no rest → 0:00. */
export const restOnWheel = (restSec: number | null) => {
  const max = REST_WHEEL.maxMinutes * 60 + REST_WHEEL.maxSeconds;
  const total = Math.min(max, Math.round((restSec ?? 0) / REST_WHEEL.step) * REST_WHEEL.step);
  return { minutes: Math.floor(total / 60), seconds: total % 60 };
};

/** The wheel's pick as stored rest: 0:00 means no rest timer. */
export const restFromWheel = (minutes: number, seconds: number) => minutes * 60 + seconds || null;
