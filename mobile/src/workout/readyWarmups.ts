/**
 * Ready-made warm-ups (roadmap 13): short drill lists matched to a routine's exercises. The card
 * in a routine's or workout's Warm-up section suggests the one that fits, and adds its drills as
 * ordinary Warm-up rows, one set each. Not the "Warm-up" routine (warmupRoutine.ts), and not the
 * warm-up for one exercise (prepExercises.ts).
 */
import { repsToSeconds } from "./timedRows";

export type ReadyWarmupKey =
  "general" | "legs" | "push" | "pull" | "handstand" | "core" | "snowboard" | "ski";

export type WarmupDrill = {
  exerciseId: string;
  /** Reps for rep exercises (each side when per side), seconds for timed ones */
  target: number;
};

export type ReadyWarmup = {
  key: ReadyWarmupKey;
  title: string;
  /** What it loosens, shown before "for <the routine's exercises>" */
  focus: string;
  drills: WarmupDrill[];
};

// Library ids (db/seed/exercises.json), named once so the lists below read as drills
const ID = {
  jumpingJacks: "f888b7fd-896a-4507-8cd0-af2029359894",
  highKnees: "1a64cac2-ca94-4d1f-a715-d3300a55a4b1",
  runInPlace: "8f3b4de0-008d-407c-bbf9-6df099d94983",
  armCircles: "cf5eb98b-f290-531b-b705-4f0198b78153",
  armSwings: "6b5e9cbe-b1fb-4b46-b959-c38307d63a37",
  shoulderCircles: "63f25bff-f7ac-5c84-ade0-a475b71247eb",
  catCow: "a0e8742d-5086-4e28-848b-497446a160ab",
  worldsGreatest: "75f01611-ec7d-576a-98c5-d8119ead2dec",
  bodyweightSquat: "76a059ae-1d97-5568-8a4f-3a8bd55d9833",
  legSwingsFront: "d2553d20-2456-4a96-8503-b5e82518fad3",
  ankleCircles: "5d5ad3a1-d985-547f-ae92-5458f7bb69eb",
  kneeToWall: "a9d5e29d-f3a7-4bd1-a8da-d520944327e2",
  heelToeRocks: "25690199-f0b2-40b4-add9-d76bc9b92668",
  cossackSquat: "0b3ae73e-1c39-493d-9df8-67b5f35f41cf",
  hipBridgeHold: "263111e8-5f6b-4a0f-a349-8dded0ca229a",
  wristCircles: "eba8b714-b6b5-5cca-b897-5856d85fd594",
  wristRocks: "76a13153-dfe7-48b8-bb00-1bf3ac232b40",
  wristExtensionCircles: "8d2b7bcb-bd19-4c4b-b461-dc94572bf4e6",
  bandDislocates: "a51af237-ef56-4aa7-8f58-c77de89491b4",
  bandPullApartRotation: "92929611-e700-4129-b71d-66e464b67224",
  scapularPushUp: "91c06ea3-d028-4ac4-a656-645727c1f2cd",
  scapularPullUp: "69d8661b-9ba3-442e-bc31-ea51444fdb6c",
  deadHang: "79054f82-9016-4925-81a9-504b3cd3cfab",
  thoracicRotation: "af675e30-b3fd-4f45-8aeb-203bbfb4bb48",
  serratusWallSlide: "b1ad2e4a-47f8-4268-91e5-96dacb73b816",
  birdDogs: "ecb9d7b0-1749-44c3-bf36-988ea07be736",
  trunkTwists: "29621b23-24c6-49c8-ba90-8efa8b2f4d35",
  kneeHugs: "bb281ddf-beb4-4cbb-b503-85c358752198",
  hipCircles: "07992995-01bf-5139-ba84-483b93b4e842",
  sideBend: "cb2d4814-ddf0-4195-bca1-ca2ce3254f60",
  sideLunges: "53ddced0-3e15-4810-8bab-b767c302e095",
  ankleBounces: "f9256c26-1856-43bd-9f83-4f4d16df930d",
  sideShuffles: "ca0fd2c5-7680-4bdd-9b91-78d0b7c50691",
};

const d = (exerciseId: string, target: number): WarmupDrill => ({ exerciseId, target });

/** General first: it is the fallback when a routine's exercises don't point at one warm-up. */
export const READY_WARMUPS: ReadyWarmup[] = [
  {
    key: "general",
    title: "General warm-up",
    focus: "Pulse up, then every big joint",
    drills: [
      d(ID.jumpingJacks, 60),
      d(ID.armCircles, 30),
      d(ID.wristRocks, 30),
      d(ID.catCow, 8),
      d(ID.legSwingsFront, 10),
      d(ID.worldsGreatest, 60),
      d(ID.bodyweightSquat, 10),
    ],
  },
  {
    key: "legs",
    title: "Legs warm-up",
    focus: "Ankles, knees and hips",
    drills: [
      d(ID.runInPlace, 60),
      // One foot, then the other: 40 s gives each about 20
      d(ID.ankleCircles, 40),
      d(ID.kneeToWall, 10),
      d(ID.heelToeRocks, 10),
      d(ID.legSwingsFront, 10),
      d(ID.hipBridgeHold, 30),
      d(ID.cossackSquat, 6),
      d(ID.bodyweightSquat, 10),
    ],
  },
  {
    key: "push",
    title: "Push warm-up",
    focus: "Wrists, shoulders and shoulder blades",
    drills: [
      d(ID.jumpingJacks, 45),
      d(ID.armCircles, 30),
      d(ID.wristCircles, 30),
      d(ID.wristRocks, 30),
      d(ID.bandDislocates, 10),
      // Overhead pressing needs the shoulder blades to turn up; pull-aparts train the opposite
      d(ID.serratusWallSlide, 8),
      d(ID.scapularPushUp, 10),
    ],
  },
  {
    key: "pull",
    title: "Pull warm-up",
    focus: "Upper back, shoulders and grip",
    drills: [
      d(ID.jumpingJacks, 45),
      d(ID.armSwings, 30),
      d(ID.catCow, 8),
      d(ID.thoracicRotation, 6),
      d(ID.bandPullApartRotation, 12),
      // A passive hang first, then the active shoulder-blade pull
      d(ID.deadHang, 30),
      d(ID.scapularPullUp, 8),
    ],
  },
  {
    key: "handstand",
    title: "Handstand warm-up",
    focus: "Wrists and overhead shoulders",
    drills: [
      d(ID.jumpingJacks, 45),
      d(ID.wristCircles, 30),
      d(ID.wristRocks, 30),
      d(ID.wristExtensionCircles, 10),
      d(ID.shoulderCircles, 30),
      d(ID.bandDislocates, 10),
      d(ID.serratusWallSlide, 8),
      d(ID.scapularPushUp, 10),
    ],
  },
  {
    key: "core",
    title: "Core warm-up",
    focus: "Spine and hips",
    drills: [
      d(ID.highKnees, 45),
      d(ID.catCow, 8),
      // One leg, then the other
      d(ID.hipCircles, 40),
      d(ID.trunkTwists, 10),
      d(ID.thoracicRotation, 5),
      d(ID.sideBend, 10),
      d(ID.kneeHugs, 8),
      // Alternating, so 6 a side
      d(ID.birdDogs, 12),
    ],
  },
  {
    key: "snowboard",
    title: "Snowboard warm-up",
    focus: "Hips, ankles and wrists, all standing",
    drills: [
      d(ID.runInPlace, 60),
      // One foot, then the other
      d(ID.ankleCircles, 40),
      d(ID.ankleBounces, 30),
      // One leg, then the other
      d(ID.hipCircles, 40),
      d(ID.trunkTwists, 10),
      // Falls land on the hands
      d(ID.wristCircles, 30),
      d(ID.bodyweightSquat, 10),
    ],
  },
  {
    key: "ski",
    title: "Ski warm-up",
    focus: "Knees, hips and both legs, all standing",
    drills: [
      d(ID.jumpingJacks, 45),
      d(ID.ankleCircles, 40),
      d(ID.legSwingsFront, 10),
      // Alternating, so 4 a side
      d(ID.sideLunges, 8),
      d(ID.trunkTwists, 10),
      d(ID.sideShuffles, 30),
      d(ID.bodyweightSquat, 10),
    ],
  },
];

/**
 * A ready warm-up by key. With `library` (the phone's exercises), drills the phone doesn't have
 * are left out: a library exercise the user deleted is never seeded again.
 */
export const readyWarmup = (key: ReadyWarmupKey, library?: { has: (id: string) => boolean }) => {
  const warmup = READY_WARMUPS.find(w => w.key === key)!;
  return library
    ? { ...warmup, drills: warmup.drills.filter(drill => library.has(drill.exerciseId)) }
    : warmup;
};

/** What the matcher needs of one exercise in the routine, outside its Warm-up section */
export type WarmupMatchItem = { name: string; pattern: string; section: string };

const GROUP: Partial<Record<string, ReadyWarmupKey>> = {
  legs: "legs",
  vertical_push: "push",
  horizontal_push: "push",
  vertical_pull: "pull",
  horizontal_pull: "pull",
  core: "core",
};

/**
 * Snow sports name their warm-up ("Skipping" is not skiing); a handstand hold or drill counts for
 * Handstand, not Push; "Wall HSPU" stays a push
 */
const groupOf = (item: WarmupMatchItem): ReadyWarmupKey | undefined => {
  if (/snowboard/i.test(item.name)) return "snowboard";
  if (/\bskiing\b|\bski touring\b/i.test(item.name)) return "ski";
  return /handstand/i.test(item.name) ? "handstand" : GROUP[item.pattern];
};

/**
 * The warm-up that fits a routine: Main exercises count twice, Accessory once. The group with the
 * most points wins when it has at least a third of them all and no tie; otherwise General.
 */
export const pickWarmup = (items: WarmupMatchItem[]): ReadyWarmupKey => {
  const points = new Map<ReadyWarmupKey, number>();
  let total = 0;
  for (const item of items) {
    if (item.section === "warmup") continue;
    const weight = item.section === "main" ? 2 : 1;
    total += weight;
    const group = groupOf(item);
    if (group) points.set(group, (points.get(group) ?? 0) + weight);
  }
  const ranked = [...points.entries()].sort((a, b) => b[1] - a[1]);
  const [first, second] = ranked;
  if (!first || first[1] * 3 < total || (second && second[1] === first[1])) return "general";
  return first[0];
};

/** The routine's exercises the warm-up is for, Main first, as "A and B" or "A, B and C" */
export const warmupFor = (items: WarmupMatchItem[], key: ReadyWarmupKey, max = 2) => {
  const fits = items
    .filter(i => i.section !== "warmup" && (key === "general" || groupOf(i) === key))
    .sort((a, b) => Number(b.section === "main") - Number(a.section === "main"));
  const names = [...new Set(fits.map(i => i.name))];
  const shown = names.slice(0, max);
  if (names.length > max) shown.push(`${names.length - max} more`);
  return shown.length < 2 ? shown.join("") : `${shown.slice(0, -1).join(", ")} and ${shown.at(-1)}`;
};

/** Roughly how long it takes: a rep drill as its timed seconds (each side), the hold's seconds, 10 s to change over */
export const warmupMinutes = (
  warmup: Pick<ReadyWarmup, "drills">,
  kindOf: (exerciseId: string) => { kind: string; perSide: boolean } | undefined
) => {
  const seconds = warmup.drills.reduce((sum, drill) => {
    const k = kindOf(drill.exerciseId);
    const work =
      k?.kind === "reps"
        ? repsToSeconds(drill.target) * (k.perSide ? 2 : 1)
        : drill.target * (k?.perSide ? 2 : 1);
    return sum + work + 10;
  }, 0);
  return Math.max(1, Math.round(seconds / 60));
};

/** The drills a routine or workout doesn't have yet, in the warm-up's order */
export const missingDrills = (warmup: ReadyWarmup, exerciseIds: Iterable<string>) => {
  const have = new Set(exerciseIds);
  return warmup.drills.filter(drill => !have.has(drill.exerciseId));
};

/**
 * The finish page's one line for a warm-up added today: the first ready warm-up whose drills
 * were all added in today's Warm-up section and none are in the routine yet. Returns its key and
 * the workout exercises that make it up.
 */
export const addedWarmup = (
  added: { workoutExerciseId: string; exerciseId: string; section: string }[],
  templateExerciseIds: Iterable<string>,
  library?: { has: (id: string) => boolean }
): { key: ReadyWarmupKey; workoutExerciseIds: string[] } | null => {
  const inTemplate = new Set(templateExerciseIds);
  const warmupAdds = added.filter(a => a.section === "warmup");
  let best: { key: ReadyWarmupKey; workoutExerciseIds: string[] } | null = null;
  for (const { key } of READY_WARMUPS) {
    // The drills the card offered: only those the phone has
    const { drills } = readyWarmup(key, library);
    if (!drills.length) continue;
    const rows = drills.map(drill => warmupAdds.find(a => a.exerciseId === drill.exerciseId));
    const whole = rows.every(Boolean) && drills.every(drill => !inTemplate.has(drill.exerciseId));
    // A short list can sit inside a longer one: the longest match is the one added
    if (whole && rows.length > (best?.workoutExerciseIds.length ?? 0))
      best = { key, workoutExerciseIds: rows.map(r => r!.workoutExerciseId) };
  }
  return best;
};

/**
 * The ready warm-ups already in a Warm-up section: all their drills that the phone has are in it.
 * Once one is in, the card stops offering the auto-pick's missing drills.
 */
export const warmupsIn = (
  warmupExerciseIds: Iterable<string>,
  library?: { has: (id: string) => boolean }
): ReadyWarmupKey[] => {
  const have = new Set(warmupExerciseIds);
  return READY_WARMUPS.flatMap(({ key }) => {
    const { drills } = readyWarmup(key, library);
    return drills.length && drills.every(drill => have.has(drill.exerciseId)) ? [key] : [];
  });
};

/** "Pull" for the Pull warm-up, as its chip and the status row name it */
export const shortTitle = (key: ReadyWarmupKey) => readyWarmup(key).title.replace(" warm-up", "");

/** "Pull warm-up is in", "Pull + Legs warm-ups are in" */
export const warmupsInLine = (keys: ReadyWarmupKey[]) =>
  keys.length === 1
    ? `${readyWarmup(keys[0]).title} is in`
    : `${keys.map(shortTitle).join(" + ")} warm-ups are in`;

const GROUP_NOUN: Record<Exclude<ReadyWarmupKey, "general">, string> = {
  legs: "legs",
  push: "pushing",
  pull: "pulling",
  handstand: "handstands",
  core: "core",
  snowboard: "snowboarding",
  ski: "skiing",
};

/**
 * Why the sheet suggests a warm-up: "Suggested: most of this routine is pulling (Pull-up and
 * Rows)", or for General "Suggested: this routine is a mix (…)".
 */
export const suggestReason = (
  items: WarmupMatchItem[],
  key: ReadyWarmupKey,
  where: "routine" | "workout" = "routine"
) => {
  const names = warmupFor(items, key);
  const list = names ? ` (${names})` : "";
  return key === "general"
    ? `Suggested: this ${where} is a mix${list}`
    : `Suggested: most of this ${where} is ${GROUP_NOUN[key]}${list}`;
};

/** The sheet opens on the suggestion, or on the first warm-up not in yet when it is */
export const sheetStart = (suggested: ReadyWarmupKey, inKeys: ReadyWarmupKey[]) =>
  inKeys.includes(suggested)
    ? (READY_WARMUPS.find(w => !inKeys.includes(w.key))?.key ?? suggested)
    : suggested;
