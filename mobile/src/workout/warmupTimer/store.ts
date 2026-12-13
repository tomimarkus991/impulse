import { Storage } from "expo-sqlite/kv-store";
import type { Section } from "../../db/types";
import type { ClockState } from "./clock";

export const BREAK_KEY = "warmupTimer.breakSec";
export const STATE_KEY = "warmupTimer.state";
const DEFAULT_BREAK_SEC = 5;

export const loadBreakSec = () => {
  const raw = Storage.getItemSync(BREAK_KEY);
  const n = Number(raw);
  return raw != null && Number.isFinite(n) ? n : DEFAULT_BREAK_SEC;
};
export const saveBreakSec = (sec: number) =>
  Storage.setItemSync(BREAK_KEY, String(Math.min(60, Math.max(0, sec))));

/**
 * The running or paused timer, so a reopened workout shows it paused (spec 1.7): the section it
 * plays, and `startedAt` (ms), when it started, for "Warm-up done · 7:40". A state saved before
 * any section could play is the Warm-up's.
 */
export const saveTimer = (
  workoutId: string,
  section: Section,
  state: ClockState,
  startedAt: number
) => Storage.setItemSync(STATE_KEY, JSON.stringify({ workoutId, section, state, startedAt }));
export const loadTimer = (
  workoutId: string
): { section: Section; state: ClockState; startedAt: number } | null => {
  try {
    const saved = JSON.parse(Storage.getItemSync(STATE_KEY) ?? "null");
    return saved?.workoutId === workoutId
      ? {
          section: (saved.section as Section | undefined) ?? "warmup",
          state: saved.state as ClockState,
          startedAt: saved.startedAt as number,
        }
      : null;
  } catch {
    return null;
  }
};
export const clearTimer = () => Storage.removeItemSync(STATE_KEY);
