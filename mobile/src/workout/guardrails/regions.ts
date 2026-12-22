import { exerciseInfo } from "../../db/exerciseInfo";
import type { SelectExercise } from "../../db/types";
import type { PainSpotKey } from "./history";

/**
 * Muscle and joint names (labels.ts MUSCLE_LABEL, AREA_LABEL) for the same place on the body.
 * Any other part is its own region: no muscle shares a name with a joint besides lower_back.
 */
const SAME_PLACE: Record<string, string> = {
  "muscle:traps": "traps",
  "joint:trapezius_neck": "traps",
  "muscle:shoulders": "shoulder",
  "joint:shoulder": "shoulder",
  "muscle:lower_back": "lower_back",
  "joint:lower_back": "lower_back",
};

/** The region of a pain spot or an exercise's muscle or joint, any side: "traps", "elbow" */
export const regionOf = (s: { kind: string; part: string }) =>
  SAME_PLACE[`${s.kind}:${s.part}`] ?? s.part;

/** The regions an exercise loads: its joints and its main and other muscles */
export const regionsOf = ({
  areas,
  muscles,
}: {
  areas: string[];
  muscles: { primary: string[]; secondary: string[] };
}): string[] => [
  ...new Set([
    ...areas.map(part => regionOf({ kind: "joint", part })),
    ...[...muscles.primary, ...muscles.secondary].map(part => regionOf({ kind: "muscle", part })),
  ]),
];

export const parseAreas = (json: string): string[] => {
  try {
    const v: unknown = JSON.parse(json);
    return Array.isArray(v) ? v.filter((a): a is string => typeof a === "string") : [];
  } catch {
    return [];
  }
};

/** An exercise row's regions; muscles fall back to the library's (exerciseInfo) */
export const exerciseRegions = (
  exercise: Pick<
    SelectExercise,
    "id" | "areas" | "muscles" | "gluteParts" | "equipment" | "level" | "instructions"
  >
) => regionsOf({ areas: parseAreas(exercise.areas), muscles: exerciseInfo(exercise).muscles });

/**
 * The spot to name a region by: the latest row's muscle or joint, with the side every row that
 * has one agrees on
 */
export const regionSpot = (rows: PainSpotKey[]): PainSpotKey => {
  const last = rows[rows.length - 1];
  const sides = new Set(rows.flatMap(r => (r.side ? [r.side] : [])));
  return { kind: last.kind, part: last.part, side: sides.size === 1 ? [...sides][0] : null };
};
