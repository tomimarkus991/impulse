import { Storage } from "expo-sqlite/kv-store";
import { TIME_STEPS, type TimeStep } from "../workout/timedStep";

const KEY = "card.timedStep";

/** The step a timed card's − / + moves by, on this phone; 5 s until another is picked */
export const timedStep = (): TimeStep => {
  try {
    const n = Number(Storage.getItemSync(KEY));
    return (TIME_STEPS as readonly number[]).includes(n) ? (n as TimeStep) : 5;
  } catch {
    return 5;
  }
};

export const setTimedStep = (step: TimeStep) => {
  try {
    Storage.setItemSync(KEY, String(step));
  } catch {
    // Not saved: the next card starts at 5 s
  }
};
