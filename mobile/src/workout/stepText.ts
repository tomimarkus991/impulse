import { formatSeconds } from "./formatTarget";
import type { OnceReason } from "./progression";

/**
 * What a step suggestion moves up to: "Wall HSPU", "+2.5 kg". Several ladders name each step,
 * since Use then asks which one.
 */
export const stepTarget = (
  s: { kind: "weight"; kg: number } | { kind: "step"; steps: { name: string }[] }
) => (s.kind === "weight" ? `+${s.kg} kg` : s.steps.map(e => e.name).join(" or "));

/**
 * Why it shows: "Every set hit 12 twice", a hold "Every set hit 45 s twice"; after one workout
 * clearly past the top "Every set went past 12", with 3+ left on every set "Every set hit 12 with
 * 3+ left", and today's alone at the top "Every set hit 12 today"
 */
export const stepReason = (kind: string, targetMax: number, once?: OnceReason) => {
  const top = kind === "time" ? formatSeconds(targetMax) : targetMax;
  if (once === "past") return `Every set went past ${top}`;
  if (once === "easy") return `Every set hit ${top} with 3+ left`;
  if (once === "today") return `Every set hit ${top} today`;
  return `Every set hit ${top} twice`;
};
