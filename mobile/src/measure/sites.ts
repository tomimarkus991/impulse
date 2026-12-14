/** Body measurement sites (spec 8 §2). Drawing data is in the Figure's coordinates (bodyPaths.ts) */
export const SITE_KEYS = [
  "neck",
  "shoulders",
  "chest",
  "upperArmFlexed",
  "upperArmRelaxed",
  "forearm",
  "waist",
  "hips",
  "thigh",
  "calf",
] as const; // top to bottom: this is the flow's order
export type SiteKey = (typeof SITE_KEYS)[number];
export type Side = "left" | "right" | "none";

type Point = { x: number; y: number };
/** A tape line: an ellipse across the body part */
export type Band = { cx: number; cy: number; rx: number; ry: number; angle: number };

export type Site = {
  key: SiteKey;
  label: string;
  sided: boolean;
  state: "flexed" | "relaxed";
  defaultOn: boolean;
  instruction: string;
  /** Tap target on the whole figure; for a sided site, the figure's left side (viewer's right) */
  dot: Point;
  /** viewBox the step screen zooms to: [x, y, width, height] */
  zoom: [number, number, number, number];
  tape: Band;
  wrong: Band[];
};

type Drawing = Pick<Site, "dot" | "zoom" | "tape" | "wrong">;

/**
 * Set by eye on the front figure. A tape spans the body part's full width at its spot, tilted
 * square to the limb (the arm runs at about 56 degrees, the shin at 85). Sided sites draw on the
 * figure's left arm and leg; the relaxed upper arm takes the other arm so its dot doesn't cover
 * the flexed one. Each zoom box keeps the same 9:8 shape, so the step screen's frame never jumps.
 */
const DRAWING: Record<SiteKey, Drawing> = {
  neck: {
    dot: { x: 330, y: 194 },
    zoom: [214, 66, 260, 231],
    tape: { cx: 330, cy: 194, rx: 44, ry: 8, angle: 0 },
    wrong: [
      { cx: 330, cy: 170, rx: 44, ry: 8, angle: 0 }, // over the larynx
    ],
  },
  shoulders: {
    dot: { x: 200, y: 255 },
    zoom: [62, 22, 668, 594],
    tape: { cx: 330, cy: 290, rx: 184, ry: 29, angle: 0 },
    wrong: [
      { cx: 330, cy: 345, rx: 126, ry: 20, angle: 0 }, // under the armpits
    ],
  },
  chest: {
    dot: { x: 390, y: 300 },
    zoom: [82, 78, 564, 502],
    tape: { cx: 330, cy: 300, rx: 131, ry: 21, angle: 0 },
    wrong: [
      { cx: 330, cy: 338, rx: 126, ry: 20, angle: -6 }, // under the armpits, tilted
    ],
  },
  upperArmFlexed: {
    dot: { x: 503, y: 351 },
    zoom: [384, 208, 280, 249],
    tape: { cx: 502.8, cy: 351.4, rx: 39, ry: 8, angle: -33.6 },
    wrong: [
      { cx: 476.8, cy: 298.6, rx: 34, ry: 8, angle: -33.6 }, // in the armpit
      { cx: 526.3, cy: 390.6, rx: 34, ry: 8, angle: -33.6 }, // near the elbow
    ],
  },
  upperArmRelaxed: {
    dot: { x: 176, y: 320 },
    zoom: [24, 214, 260, 231],
    tape: { cx: 176, cy: 319.7, rx: 38, ry: 8, angle: 33.6 },
    wrong: [
      { cx: 157.7, cy: 351.4, rx: 39, ry: 8, angle: 33.6 }, // the biggest point when flexed
    ],
  },
  forearm: {
    dot: { x: 558, y: 436 },
    zoom: [462, 350, 260, 231],
    tape: { cx: 557.6, cy: 436.3, rx: 38, ry: 8, angle: -33 },
    wrong: [
      { cx: 611.7, cy: 518.4, rx: 22, ry: 8, angle: -33 }, // at the wrist
    ],
  },
  waist: {
    dot: { x: 330, y: 500 },
    zoom: [110, 275, 486, 432],
    tape: { cx: 330, cy: 500, rx: 104, ry: 17, angle: 0 },
    wrong: [
      { cx: 330, cy: 430, rx: 108, ry: 17, angle: 0 }, // at the lowest ribs
      { cx: 330, cy: 552, rx: 111, ry: 18, angle: 0 }, // on the hip bones
    ],
  },
  hips: {
    dot: { x: 226, y: 630 },
    zoom: [102, 357, 530, 471],
    tape: { cx: 330, cy: 635, rx: 127, ry: 20, angle: 0 },
    wrong: [
      { cx: 330, cy: 552, rx: 111, ry: 18, angle: 0 }, // on the hip bones
    ],
  },
  thigh: {
    dot: { x: 402, y: 720 },
    zoom: [302, 649, 260, 231],
    tape: { cx: 402, cy: 720.3, rx: 62, ry: 10, angle: -5 },
    wrong: [
      { cx: 408.2, cy: 817.7, rx: 45, ry: 8, angle: -5 }, // just above the knee
    ],
  },
  calf: {
    dot: { x: 427, y: 960 },
    zoom: [317, 895, 288, 256],
    tape: { cx: 427, cy: 959.8, rx: 44, ry: 8, angle: -5 },
    wrong: [
      { cx: 435.5, cy: 1094.1, rx: 25, ry: 8, angle: -5 }, // at the ankle
    ],
  },
};

const site = (
  key: SiteKey,
  label: string,
  sided: boolean,
  state: Site["state"],
  defaultOn: boolean,
  instruction: string
): Site => ({ key, label, sided, state, defaultOn, instruction, ...DRAWING[key] });

export const SITES: Site[] = [
  site(
    "neck",
    "Neck",
    false,
    "relaxed",
    false,
    "Relax, and put the tape just below the larynx, level all round."
  ),
  site(
    "shoulders",
    "Shoulders",
    false,
    "relaxed",
    false,
    "Let the arms hang, and take the tape around the widest point of the shoulders."
  ),
  site(
    "chest",
    "Chest",
    false,
    "relaxed",
    true,
    "Breathe out normally, and put the tape at nipple level, level all round."
  ),
  site(
    "upperArmFlexed",
    "Upper arm (flexed)",
    true,
    "flexed",
    true,
    "Bend the elbow and tense. Tape around the biggest point of the biceps, level all round."
  ),
  site(
    "upperArmRelaxed",
    "Upper arm (relaxed)",
    true,
    "relaxed",
    false,
    "Let the arm hang, and put the tape halfway between the shoulder tip and the elbow."
  ),
  site(
    "forearm",
    "Forearm",
    true,
    "relaxed",
    true,
    "Rest the hand open, palm up, and put the tape at the biggest point below the elbow."
  ),
  site(
    "waist",
    "Waist",
    false,
    "relaxed",
    true,
    "Breathe out normally, and put the tape at the navel."
  ),
  site(
    "hips",
    "Hips",
    false,
    "relaxed",
    false,
    "Stand with the feet together, and put the tape at the widest point of the buttocks."
  ),
  site(
    "thigh",
    "Thigh",
    true,
    "relaxed",
    false,
    "Stand on both legs, and put the tape halfway between the hip crease and the knee."
  ),
  site(
    "calf",
    "Calf",
    true,
    "relaxed",
    false,
    "Stand on both legs, and put the tape at the biggest point of the calf."
  ),
];

export const DEFAULT_SITES = SITES.filter(s => s.defaultOn).map(s => s.key);
export const siteOf = (key: SiteKey) => SITES.find(s => s.key === key)!;
/** Picked keys in the flow's top-to-bottom order, unknown ones dropped */
export const orderSites = (keys: readonly string[]): SiteKey[] =>
  SITE_KEYS.filter(k => keys.includes(k));
/** The sides a site is measured on */
export const sidesOf = (key: SiteKey): Side[] => (siteOf(key).sided ? ["left", "right"] : ["none"]);
