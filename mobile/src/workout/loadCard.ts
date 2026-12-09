import type { LoadStyle } from "../db/types";
import type { Load } from "./setBlocks";

/** − / + on the weight card change the kg by this much (hold to repeat), unless the exercise has its own. */
export const LOAD_STEP_KG = 1;

/** The steps offered under the weight; the pick is remembered per exercise. */
export const LOAD_STEPS = [0.5, 1, 2] as const;

/** The seconds − / + change a timed exercise by, picked in the set editor; 5 s unless changed. */
export const TIME_STEPS = [1, 5, 15, 30, 60] as const;
export const TIME_STEP_SEC = 5;
/** Holds shorter than this step by 1 s until the user picks a step */
const SHORT_HOLD_SEC = 20;

/** A hold's step: the user's pick, else 1 s under 20 s of hold and 5 s from 20 s up. */
export const timeStepFor = (own: number | null, seconds: number | null) =>
  own ?? (seconds != null && seconds < SHORT_HOLD_SEC ? 1 : TIME_STEP_SEC);

/** A time step's chip: "15 s", "1 min". */
export const timeStepLabel = (sec: number) => (sec >= 60 ? `${sec / 60} min` : `${sec} s`);

/** An exercise's step: the user's pick, else the library's, else 1 kg. */
export const loadStepFor = (own: number | null, library: number | null) =>
  own ?? library ?? LOAD_STEP_KG;

const round = (n: number) => Math.round(n * 100) / 100;

/** The load one step up or down; never below 0, and 0 kg is stored as no kg. */
export const stepLoad = (load: Load, dir: 1 | -1, step: number = LOAD_STEP_KG): Load => ({
  ...load,
  loadKg: Math.max(0, round((load.loadKg ?? 0) + dir * step)) || null,
});

/** The card's big number: added kg on bodyweight exercises (`+14`), the weight otherwise. */
export const loadNumber = (load: Load, loadStyle: LoadStyle) => {
  const kg = String(load.loadKg ?? 0);
  return loadStyle === "bodyweight" ? `+${kg}` : kg;
};

/** The small line under it. */
export const loadCaption = (load: Load, loadStyle: LoadStyle) => {
  if (loadStyle === "external") return "weight";
  return load.loadKg ? "added weight" : "no added weight";
};
