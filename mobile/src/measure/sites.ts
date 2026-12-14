/** Body measurement sites (spec 8 §2). Drawing data is in the Figure's coordinates (bodyPaths.ts) */
export const SITE_KEYS = [
  "neck", "shoulders", "chest", "upperArmFlexed", "upperArmRelaxed",
  "forearm", "waist", "hips", "thigh", "calf",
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

/** Provisional zoom box (about 260x230) centred on a dot; Task 11 sets the real ones by eye */
const zoomAround = (p: Point): [number, number, number, number] => [p.x - 130, p.y - 115, 260, 230];
/** Provisional horizontal tape across a dot */
const flat = (p: Point, rx = 60): Band => ({ cx: p.x, cy: p.y, rx, ry: 12, angle: 0 });

const dotOf = {
  neck: { x: 330, y: 180 },
  shoulders: { x: 205, y: 262 },
  chest: { x: 385, y: 300 },
  upperArmFlexed: { x: 486, y: 330 },
  // On the other arm from upperArmFlexed so the two dots don't cover each other
  upperArmRelaxed: { x: 172, y: 330 },
  forearm: { x: 585, y: 470 },
  waist: { x: 330, y: 445 },
  hips: { x: 330, y: 560 },
  thigh: { x: 400, y: 760 },
  calf: { x: 430, y: 990 },
} satisfies Record<SiteKey, Point>;

const site = (
  key: SiteKey,
  label: string,
  sided: boolean,
  state: Site["state"],
  defaultOn: boolean,
  instruction: string,
  extra: { tape?: Band; wrong?: Band[] } = {}
): Site => ({
  key,
  label,
  sided,
  state,
  defaultOn,
  instruction,
  dot: dotOf[key],
  zoom: zoomAround(dotOf[key]),
  tape: extra.tape ?? flat(dotOf[key]),
  wrong: extra.wrong ?? [],
});

export const SITES: Site[] = [
  site("neck", "Neck", false, "relaxed", false, "Relax, and put the tape just below the larynx, level all round."),
  site("shoulders", "Shoulders", false, "relaxed", false, "Let the arms hang, and take the tape around the widest point of the shoulders."),
  site("chest", "Chest", false, "relaxed", true, "Breathe out normally, and put the tape at nipple level, level all round."),
  site("upperArmFlexed", "Upper arm (flexed)", true, "flexed", true,
    "Bend the elbow and tense. Tape around the biggest point of the biceps, level all round.", {
      tape: { cx: 482, cy: 338, rx: 64, ry: 12, angle: -33.6 },
      wrong: [
        { cx: 452, cy: 282, rx: 50, ry: 12, angle: -33.6 }, // armpit
        { cx: 528, cy: 392, rx: 50, ry: 12, angle: -33.6 }, // near the elbow
      ],
    }),
  site("upperArmRelaxed", "Upper arm (relaxed)", true, "relaxed", false,
    "Let the arm hang, and put the tape halfway between the shoulder tip and the elbow.", {
      // Mirror of the flexed tape, halfway shoulder to elbow
      tape: { cx: 172, cy: 338, rx: 64, ry: 12, angle: 33.6 },
    }),
  site("forearm", "Forearm", true, "relaxed", true,
    "Rest the hand open, palm up, and put the tape at the biggest point below the elbow.", {
      wrong: [{ cx: 618, cy: 531, rx: 40, ry: 10, angle: 0 }], // wrist
    }),
  site("waist", "Waist", false, "relaxed", true, "Breathe out normally, and put the tape at the navel."),
  site("hips", "Hips", false, "relaxed", false, "Stand with the feet together, and put the tape at the widest point of the buttocks."),
  site("thigh", "Thigh", true, "relaxed", false, "Stand on both legs, and put the tape halfway between the hip crease and the knee."),
  site("calf", "Calf", true, "relaxed", false, "Stand on both legs, and put the tape at the biggest point of the calf."),
];

export const DEFAULT_SITES = SITES.filter(s => s.defaultOn).map(s => s.key);
export const siteOf = (key: SiteKey) => SITES.find(s => s.key === key)!;
/** Picked keys in the flow's top-to-bottom order, unknown ones dropped */
export const orderSites = (keys: readonly string[]): SiteKey[] =>
  SITE_KEYS.filter(k => keys.includes(k));
/** The sides a site is measured on */
export const sidesOf = (key: SiteKey): Side[] => (siteOf(key).sided ? ["left", "right"] : ["none"]);
