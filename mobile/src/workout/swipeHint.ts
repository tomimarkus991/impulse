import { Storage } from "expo-sqlite/kv-store";

/** Workouts that teach "swipe a set left to skip it", until the user swipes once themselves */
export const SWIPE_HINT_WORKOUTS = 3;
const KEY = "swipeHint";

export type SwipeHintState = { workouts: string[]; done: boolean };

/**
 * Whether this workout shows the hint, and the state after counting it: one of the first
 * `SWIPE_HINT_WORKOUTS` workouts, until the user has swiped or closed it.
 */
export const swipeHintFor = (state: SwipeHintState, workoutId: string) => {
  if (state.done) return { show: false, state };
  if (state.workouts.includes(workoutId)) return { show: true, state };
  if (state.workouts.length >= SWIPE_HINT_WORKOUTS) return { show: false, state };
  return { show: true, state: { ...state, workouts: [...state.workouts, workoutId] } };
};

const read = (): SwipeHintState => {
  try {
    const v = JSON.parse(Storage.getItemSync(KEY) ?? "null");
    return v && Array.isArray(v.workouts) ? v : { workouts: [], done: false };
  } catch {
    return { workouts: [], done: false };
  }
};

const write = (state: SwipeHintState) => {
  try {
    Storage.setItemSync(KEY, JSON.stringify(state));
  } catch {}
};

/** Whether the workout shows the swipe hint; counts it as one of the hint's workouts. */
export const takeSwipeHint = (workoutId: string) => {
  const { show, state } = swipeHintFor(read(), workoutId);
  write(state);
  return show;
};

/** The user swiped a set or closed the hint: never show it again. */
export const endSwipeHint = () => write({ ...read(), done: true });
