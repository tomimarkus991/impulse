import type { LoadStyle } from "../db/types";
import { equipmentGroup } from "./exerciseFilter";

/**
 * The plates a kg would take, only for show: added kg hangs on a dip belt, a barbell's kg is the
 * bar plus a stack on each side, and a dumbbell's or machine's kg is drawn as a stack with no bar.
 * Standard plates, biggest first.
 */
export const PLATES = [20, 15, 10, 5, 2.5, 1.25] as const;
export type Plate = (typeof PLATES)[number];

export const BAR_KG = 20;
/** A routine's − / + step until another is picked. */
export const KG_STEP = 1;

/** The steps a routine's kg can be changed by. */
export const KG_STEPS = [0.5, 1, 2] as const;
export const KG_MAX: Record<LoadStyle, number> = { bodyweight: 60, external: 200 };

/**
 * Only a barbell exercise's kg includes the 20 kg bar. `equipment` is the exercise's own or the
 * library's (db/exerciseInfo); unknown equipment gets no bar.
 */
export const usesBar = (style: LoadStyle, equipment: string | null): boolean =>
  style === "external" && equipmentGroup(equipment) === "barbell";

/** The plates on one side of the bar, or the whole kg off the bar; kg no plate makes is left out. */
export const platesFor = (kg: number | null, onBar: boolean): Plate[] => {
  let left = onBar ? ((kg ?? 0) - BAR_KG) / 2 : (kg ?? 0);
  const plates: Plate[] = [];
  for (const plate of PLATES) {
    while (left >= plate - 1e-9) {
      plates.push(plate);
      left -= plate;
    }
  }
  return plates;
};

const clamp = (kg: number, style: LoadStyle) => Math.min(KG_MAX[style], Math.max(0, kg));
const orNull = (kg: number) => (kg > 0 ? kg : null);
const round = (kg: number) => Math.round(kg * 100) / 100;

/** One − / + step on the step's grid; an off-grid kg snaps to the next grid kg that way. */
export const stepKg = (
  kg: number | null,
  dir: 1 | -1,
  style: LoadStyle,
  step: number = KG_STEP
): number | null => {
  const from = kg ?? 0;
  const snapped = dir > 0 ? Math.floor(from / step + 1e-9) : Math.ceil(from / step - 1e-9);
  return orNull(clamp(round((snapped + dir) * step), style));
};

/** The slider moves 1 kg at a time up to this, then 2 kg at a time, so light loads get room. */
const FINE_UP_TO = 10;
const notches = (style: LoadStyle) => FINE_UP_TO + (KG_MAX[style] - FINE_UP_TO) / 2;
const kgAtNotch = (n: number) => (n <= FINE_UP_TO ? n : FINE_UP_TO + (n - FINE_UP_TO) * 2);
const notchOf = (kg: number) => (kg <= FINE_UP_TO ? kg : FINE_UP_TO + (kg - FINE_UP_TO) / 2);

/** The kg at slider position 0–1; 0 is no kg. */
export const kgFromSlider = (position: number, style: LoadStyle): number | null => {
  const n = Math.round(Math.min(1, Math.max(0, position)) * notches(style));
  return orNull(clamp(kgAtNotch(n), style));
};

/** The slider position 0–1 for a kg. */
export const sliderFromKg = (kg: number | null, style: LoadStyle): number =>
  notchOf(clamp(kg ?? 0, style)) / notches(style);
