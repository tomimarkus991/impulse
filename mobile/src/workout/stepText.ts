import { formatSeconds } from "./formatTarget";

/**
 * What a step suggestion moves up to: "Wall HSPU", "+2.5 kg". Several ladders name each step,
 * since Use then asks which one.
 */
export const stepTarget = (
  s: { kind: "weight"; kg: number } | { kind: "step"; steps: { name: string }[] }
) => (s.kind === "weight" ? `+${s.kg} kg` : s.steps.map(e => e.name).join(" or "));

/** Why it shows: "Every set hit 12 twice", a hold "Every set hit 45 s twice" */
export const stepReason = (kind: string, targetMax: number) =>
  `Every set hit ${kind === "time" ? formatSeconds(targetMax) : targetMax} twice`;
