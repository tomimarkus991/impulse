/**
 * Gentle drills for a sore spot: when pain or "feels off" was logged on a spot in the last two
 * weeks, or its body log is still ongoing, a card in the Warm-up section offers these first. Not
 * the ready warm-ups (readyWarmups.ts), which follow the routine's exercises.
 */
import { differenceInCalendarDays, subDays } from "date-fns";
import { felt, isOngoing, type BodyRow } from "./bodySpots";
import { fromYmd, ymd } from "./guardrails/history";
import type { WarmupDrill } from "./readyWarmups";

export type SpotWarmup = {
  /** One card per key: a muscle and its joint area share one, e.g. traps and the neck */
  key: string;
  label: string;
  /** "kind:part" of the body-log spots it covers, either side */
  spots: string[];
  drills: WarmupDrill[];
};

// Library ids (db/seed/exercises.json), named once so the lists below read as drills
const ID = {
  neckHalfCircles: "634224bb-6c42-44ca-a9e4-da957c637e07",
  levatorStretch: "1f2ef79a-d097-4ad3-a274-4bd2bf246092",
  sideNeckStretch: "7ee530a1-e78c-5e29-a1d0-6156d5bf0d75",
  wristCircles: "eba8b714-b6b5-5cca-b897-5856d85fd594",
  wristExtFingersUp: "50065ace-e1e8-4120-8400-a12d155a5f29",
  wristExtFingersDown: "74b80a1c-1949-4ec3-80f9-61a07608215f",
  wristExtensionCircles: "8d2b7bcb-bd19-4c4b-b461-dc94572bf4e6",
  tricepsNerveGlides: "9c244dda-f93c-47a9-8a6a-24fa6d4e2003",
  tricepsStretch: "c4ce63c4-513a-569c-86b8-a6c22efe2049",
  shoulderCircles: "63f25bff-f7ac-5c84-ade0-a475b71247eb",
  armCircles: "cf5eb98b-f290-531b-b705-4f0198b78153",
  armSwings: "6b5e9cbe-b1fb-4b46-b959-c38307d63a37",
  kneelingScapPushUp: "86a29306-9efe-4db9-859d-1b1ddbf558e2",
  dynamicChestStretch: "65d474dd-6f17-5536-9480-37168600ddd1",
  threadTheNeedle: "b9e3ca33-d4c8-47ac-aa8b-d8e007a3d22a",
  thoracicRotation: "af675e30-b3fd-4f45-8aeb-203bbfb4bb48",
  catCow: "a0e8742d-5086-4e28-848b-497446a160ab",
  pelvicTilt: "79e51f45-c7b0-57d8-90e0-3a1f64548e77",
  childsPose: "91c1986f-e50d-50e2-a9b8-f98ead9c1235",
  babyCobra: "bd9cf5a0-70e1-4870-8f4c-044949d46f32",
  sideBend: "cb2d4814-ddf0-4195-bca1-ca2ce3254f60",
  trunkTwists: "29621b23-24c6-49c8-ba90-8efa8b2f4d35",
  hipCircles: "07992995-01bf-5139-ba84-483b93b4e842",
  hipBridgeHold: "263111e8-5f6b-4a0f-a349-8dded0ca229a",
  piriformisStretch: "72908460-6e94-4109-8edd-a3841ab864af",
  legSwingsFront: "d2553d20-2456-4a96-8503-b5e82518fad3",
  legSwingsSide: "ebc1a362-6df5-4fc5-8938-16308224fc42",
  legAndHipStretch: "63686174-7eef-418b-90e7-0930d6d12400",
  dynamicQuadStretch: "8610b35c-dcc9-4112-9db1-6d254111822d",
  controlledButtKicks: "a9d76104-3368-449b-8709-d55b10230b2c",
  hamstringScoops: "c766fdd5-6df6-481f-82d8-7ddbaf2ec870",
  bentLegHamstringStretch: "1d208e6a-1b04-45f1-8768-bc2d241ecea2",
  adductorRocks: "2e8a7a22-cb8c-46ac-b57e-007f75672dc7",
  gateOpeners: "d89cd1ac-6b10-4d58-a5df-cfbc0f359024",
  kneeToWall: "a9d5e29d-f3a7-4bd1-a8da-d520944327e2",
  ankleCircles: "5d5ad3a1-d985-547f-ae92-5458f7bb69eb",
  heelToeRocks: "25690199-f0b2-40b4-add9-d76bc9b92668",
  sideFootRocks: "c1d41941-a6ec-4e88-8fd7-e1325191c022",
  calfStretchWall: "63e52b7c-7c48-5de9-882a-326a380d3791",
};

const d = (exerciseId: string, target: number): WarmupDrill => ({ exerciseId, target });

/**
 * Two or three easy drills per spot, mobility before load. Targets are reps for rep exercises
 * (each side when per side) and seconds for timed ones, as in the ready warm-ups. Biceps has no
 * good gentle drill in the library, so it has no card.
 */
export const SPOT_WARMUPS: SpotWarmup[] = [
  {
    key: "neck",
    label: "Traps / neck",
    spots: ["muscle:traps", "joint:trapezius_neck"],
    drills: [d(ID.neckHalfCircles, 6), d(ID.levatorStretch, 20), d(ID.sideNeckStretch, 20)],
  },
  {
    key: "shoulder",
    label: "Shoulder",
    spots: ["muscle:shoulders", "joint:shoulder"],
    drills: [d(ID.shoulderCircles, 30), d(ID.armCircles, 30), d(ID.kneelingScapPushUp, 8)],
  },
  {
    key: "wrist",
    label: "Wrist / forearm",
    spots: ["joint:wrist", "muscle:forearms"],
    drills: [d(ID.wristCircles, 30), d(ID.wristExtFingersDown, 20), d(ID.wristExtFingersUp, 20)],
  },
  {
    key: "fingers",
    label: "Fingers",
    spots: ["joint:fingers"],
    drills: [d(ID.wristExtFingersUp, 20), d(ID.wristExtFingersDown, 20)],
  },
  {
    key: "elbow",
    label: "Elbow",
    spots: ["joint:elbow"],
    drills: [
      d(ID.wristExtensionCircles, 10),
      d(ID.tricepsNerveGlides, 10),
      d(ID.wristExtFingersDown, 20),
    ],
  },
  {
    key: "triceps",
    label: "Triceps",
    spots: ["muscle:triceps"],
    drills: [d(ID.armCircles, 30), d(ID.tricepsNerveGlides, 10), d(ID.tricepsStretch, 20)],
  },
  {
    key: "chest",
    label: "Chest",
    spots: ["muscle:chest"],
    drills: [d(ID.armSwings, 30), d(ID.dynamicChestStretch, 30), d(ID.armCircles, 30)],
  },
  {
    key: "upper_back",
    label: "Upper back",
    spots: ["muscle:upper_back", "muscle:lats"],
    drills: [d(ID.catCow, 8), d(ID.thoracicRotation, 6), d(ID.threadTheNeedle, 6)],
  },
  {
    key: "lower_back",
    label: "Lower back",
    spots: ["muscle:lower_back", "joint:lower_back"],
    drills: [d(ID.catCow, 8), d(ID.pelvicTilt, 30), d(ID.childsPose, 30)],
  },
  {
    key: "abs",
    label: "Abs",
    spots: ["muscle:abs", "muscle:obliques"],
    drills: [d(ID.catCow, 8), d(ID.trunkTwists, 10), d(ID.sideBend, 10)],
  },
  {
    key: "glutes",
    label: "Glutes",
    spots: ["muscle:glutes"],
    drills: [d(ID.hipCircles, 40), d(ID.hipBridgeHold, 30), d(ID.piriformisStretch, 20)],
  },
  {
    key: "hip_flexors",
    label: "Hip flexors",
    spots: ["muscle:hip_flexors"],
    drills: [d(ID.hipCircles, 40), d(ID.legSwingsFront, 10), d(ID.legAndHipStretch, 6)],
  },
  {
    key: "quads",
    label: "Quads",
    spots: ["muscle:quads"],
    drills: [d(ID.controlledButtKicks, 10), d(ID.dynamicQuadStretch, 10)],
  },
  {
    key: "hamstrings",
    label: "Hamstrings",
    spots: ["muscle:hamstrings"],
    drills: [
      d(ID.hamstringScoops, 10),
      d(ID.legSwingsFront, 10),
      d(ID.bentLegHamstringStretch, 20),
    ],
  },
  {
    key: "adductors",
    label: "Adductors",
    spots: ["muscle:adductors"],
    drills: [d(ID.legSwingsSide, 10), d(ID.adductorRocks, 8), d(ID.gateOpeners, 8)],
  },
  {
    key: "knee",
    label: "Knee",
    spots: ["joint:knee"],
    drills: [d(ID.kneeToWall, 8), d(ID.controlledButtKicks, 10), d(ID.legSwingsFront, 10)],
  },
  {
    key: "ankle",
    label: "Ankle",
    spots: ["joint:ankle"],
    drills: [d(ID.ankleCircles, 40), d(ID.heelToeRocks, 10), d(ID.kneeToWall, 8)],
  },
  {
    key: "calves",
    label: "Calves",
    spots: ["muscle:calves"],
    drills: [d(ID.ankleCircles, 40), d(ID.heelToeRocks, 10), d(ID.calfStretchWall, 30)],
  },
  {
    key: "shins",
    label: "Shins",
    spots: ["muscle:shins"],
    drills: [d(ID.heelToeRocks, 10), d(ID.sideFootRocks, 10), d(ID.ankleCircles, 40)],
  },
];

/** The drills for a body-log spot, any side; undefined for a spot without a good match */
export const spotWarmupFor = (spot: { kind: string; part: string }) =>
  SPOT_WARMUPS.find(w => w.spots.includes(`${spot.kind}:${spot.part}`));

export const SORE_DAYS = 14;

export type SoreSpot = {
  warmup: SpotWarmup;
  /** The latest day it was felt */
  last: string;
  ongoing: boolean;
};

/**
 * Spots felt in the last two weeks (the Body section's rule: pain or a feels-off log), or with a
 * body log still ongoing. One per drill list, ongoing first, then the latest first. Drills the
 * phone's library lacks and drills already in the routine are left out; a spot with none left
 * gets no card.
 */
export const soreSpots = (
  rows: BodyRow[],
  now: Date,
  {
    library,
    haveIds = [],
    hidden = () => false,
  }: {
    library?: { has: (id: string) => boolean };
    haveIds?: Iterable<string>;
    hidden?: (key: string) => boolean;
  } = {}
): SoreSpot[] => {
  const from = ymd(subDays(now, SORE_DAYS));
  const have = new Set(haveIds);
  const byKey = new Map<string, SoreSpot>();
  for (const r of rows) {
    if (!felt(r) || !(r.date >= from || isOngoing(r))) continue;
    const warmup = spotWarmupFor(r);
    if (!warmup || hidden(warmup.key)) continue;
    const s = byKey.get(warmup.key) ?? { warmup, last: r.date, ongoing: false };
    s.ongoing ||= isOngoing(r);
    if (r.date > s.last) s.last = r.date;
    byKey.set(warmup.key, s);
  }
  return [...byKey.values()]
    .map(s => ({
      ...s,
      warmup: {
        ...s.warmup,
        drills: s.warmup.drills.filter(
          drill => (!library || library.has(drill.exerciseId)) && !have.has(drill.exerciseId)
        ),
      },
    }))
    .filter(s => s.warmup.drills.length > 0)
    .sort((a, b) => Number(b.ongoing) - Number(a.ongoing) || b.last.localeCompare(a.last));
};

/** "sore today", "sore yesterday", "sore 3 days ago"; an older ongoing log is "still sore" */
export const soreAgo = (spot: Pick<SoreSpot, "last" | "ongoing">, now: Date) => {
  const days = differenceInCalendarDays(now, fromYmd(spot.last));
  if (days > SORE_DAYS) return "still sore";
  if (days <= 0) return "sore today";
  return days === 1 ? "sore yesterday" : `sore ${days} days ago`;
};
