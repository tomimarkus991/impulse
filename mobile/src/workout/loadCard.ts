import type { LoadStyle } from "../db/types";
import type { Load } from "./setBlocks";

/** − / + on the weight card change the kg by this much (hold to repeat). */
export const LOAD_STEP_KG = 1;

const round = (n: number) => Math.round(n * 100) / 100;

/** The load one step up or down; never below 0, and 0 kg is stored as no kg. */
export const stepLoad = (load: Load, dir: 1 | -1): Load => ({
  ...load,
  loadKg: Math.max(0, round((load.loadKg ?? 0) + dir * LOAD_STEP_KG)) || null,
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
