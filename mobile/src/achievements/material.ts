import type { BadgeState } from "./types";

export type MaterialName =
  | "Chalk"
  | "Steel"
  | "Glass"
  | "Flames"
  | "Gold"
  | "Titanium"
  | "Marble"
  | "Carbon"
  | "Ice"
  | "Aurora"
  | "Pool"
  | "Damascus";

export type Material = {
  name: MaterialName;
  /** The symbol's and text's colour */
  ink: string;
  /** The engraving's light edge, drawn 1.5 px under the ink */
  light: string;
  /** The level plate's fill */
  plate: string;
  /** A glow behind the mark, for materials that go both light and dark (Gold) */
  halo?: string;
  /** A dark panel behind the text, for patterns too busy to read text on (Damascus) */
  backing?: string;
};

/** Spec 3: the 12 materials, in the prototype's order. */
export const MATERIALS: Material[] = [
  { name: "Chalk", ink: "#E8E6E1", light: "#00000000", plate: "#00000055" },
  { name: "Steel", ink: "#2A2D31", light: "#FFFFFF66", plate: "#FFFFFF40" },
  { name: "Glass", ink: "#FFFFFF", light: "#00000000", plate: "#00000040" },
  { name: "Flames", ink: "#FFF4E0", light: "#00000099", plate: "#00000066" },
  { name: "Gold", ink: "#3D2504", light: "#FFF3C4", plate: "#FFF3C455", halo: "#FFE9A8" },
  { name: "Titanium", ink: "#FFFFFF", light: "#00000000", plate: "#00000040" },
  { name: "Marble", ink: "#F2EBDD", light: "#00000099", plate: "#00000066" },
  { name: "Carbon", ink: "#E6E9EE", light: "#00000099", plate: "#00000066" },
  { name: "Ice", ink: "#16344A", light: "#FFFFFF88", plate: "#FFFFFF40" },
  { name: "Aurora", ink: "#FFFFFF", light: "#00000066", plate: "#00000055" },
  { name: "Pool", ink: "#FFFFFF", light: "#00305066", plate: "#00203055" },
  {
    name: "Damascus",
    ink: "#FFFFFF",
    light: "#00000000",
    plate: "#000000AA",
    backing: "#000000B3",
  },
];

/** FNV-1a: a small, stable string hash. */
const hash = (s: string) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
};

/**
 * Spec 3: random but fixed. The badge id with the earning workout's id (in the backup, different
 * per user), or with the unlock time for badges no workout earns. Locked badges have none.
 */
export const materialOf = (s: BadgeState): Material | null => {
  if (s.unlockedAt == null) return null;
  const seed = `${s.badge.id}|${s.earnedBy?.workoutId ?? s.unlockedAt}`;
  return MATERIALS[hash(seed) % MATERIALS.length];
};

/** The material with this name. */
export const materialNamed = (name: MaterialName): Material =>
  MATERIALS.find(m => m.name === name)!;

/**
 * A started badge's faded preview: fixed per badge. The material it unlocks with can differ,
 * as that one is seeded by the earning workout.
 */
export const previewMaterialOf = (s: BadgeState): Material =>
  MATERIALS[hash(s.badge.id) % MATERIALS.length];
