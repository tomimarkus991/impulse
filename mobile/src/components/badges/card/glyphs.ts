import type { Glyph } from "../../../achievements/types";

/** A symbol on a 64×64 grid, stroked with round caps and joins, never filled. */
export type Shape = {
  paths: string[];
  circles?: [number, number, number][];
  rects?: [number, number, number, number, number][];
};

export const GLYPHS: Record<Glyph, Shape> = {
  vertical_pull: {
    paths: ["M8 10H56", "M18 10L22 28L28 30H36L42 28L46 10", "M32 30V46M32 46L27 60M32 46L37 60"],
    circles: [[32, 22, 5]],
  },
  horizontal_pull: {
    paths: ["M30 14H58", "M6 56L42 36", "M42 36L34 26L38 14", "M4 58H18"],
    circles: [[49, 31, 5]],
  },
  vertical_push: {
    paths: ["M8 58H56", "M20 57L32 40L44 57", "M32 40V22M32 22L28 6M32 22L36 6"],
    circles: [[32, 51, 5]],
  },
  horizontal_push: { paths: ["M4 57H60", "M8 52L44 40", "M44 40V57"], circles: [[51, 37.5, 5]] },
  straight_arm: { paths: ["M10 8H54", "M26 8L32 30", "M32 30L60 26"], circles: [[24, 32, 5]] },
  arms: { paths: ["M20 32H44", "M14 24V40M20 19V45M44 19V45M50 24V40"] },
  legs: {
    paths: ["M31 19L22 40L40 38L36 56H46", "M30 22L48 25", "M10 58H54"],
    circles: [[33, 12, 5]],
  },
  core: { paths: ["M24 21V44H58", "M24 24L17 52", "M8 54H30"], circles: [[24, 15, 5]] },
  wrist_forearm: {
    paths: ["M27 12V22M36 12V22", "M18 24H30", "M24 36L22 58M40 36L42 58"],
    rects: [[18, 12, 28, 24, 8]],
  },
  mobility: {
    paths: ["M6 54H58", "M32 54V31", "M32 33L20 22M32 33L44 22"],
    circles: [[32, 23, 5]],
  },
  cardio: {
    paths: [
      "M32 54L14 36C6 28 10 14 22 14C27 14 30 17 32 20C34 17 37 14 42 14C54 14 58 28 50 36Z",
      "M10 34H22L27 26L33 42L37 34H54",
    ],
  },
  workouts: {
    paths: ["M10 24H54M22 8V18M42 8V18", "M23 39L29 45L41 33"],
    rects: [[10, 14, 44, 40, 6]],
  },
  streaks: {
    paths: [
      "M32 58C20 58 14 50 14 40C14 30 22 24 24 12C30 18 32 24 32 30C34 26 38 22 38 17C46 25 50 33 50 42C50 52 43 58 32 58Z",
      "M32 52C27 52 24 48 24 44C24 39 28 36 30 32C34 36 40 40 40 45C40 49 36 52 32 52Z",
    ],
  },
  smart: {
    paths: [
      "M32 14V54M22 54H42M10 20H54",
      "M10 20L5 34M10 20L15 34M54 20L49 34M54 20L59 34",
      "M3 34Q10 42 17 34M47 34Q54 42 61 34",
    ],
    circles: [[32, 11, 3]],
  },
};
