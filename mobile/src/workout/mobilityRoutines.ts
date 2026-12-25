/**
 * Ready-made mobility routines (roadmap 31): drill lists that play on their own in the guided
 * timer (spec 15). Play turns one into a routine of timed Main rows once (db/mobility), starts a
 * workout from it and opens the timer, so it's logged and counted like any workout.
 */
import { switchSecondsOf } from "../db/seed/library";
import type { TemplateItemInput } from "../db/templates";

export type MobilityKey = "hips" | "shoulders" | "spine" | "hamstrings" | "wrists" | "full";

export type MobilityRoutine = {
  key: MobilityKey;
  title: string;
  /** What it opens up, under the title */
  focus: string;
  drills: MobilityDrill[];
};

/** A mobility drill is always held or played for a time, never counted in reps */
export type MobilityDrill = {
  exerciseId: string;
  /** Seconds; each side when the exercise is per side */
  seconds: number;
};

// Library ids (db/seed/exercises.json), named once so the lists below read as drills
const ID = {
  catCow: "a0e8742d-5086-4e28-848b-497446a160ab",
  couchStretch: "3d689b2a-f1ca-4d58-8f9a-61c18ea14b91",
  hipSwitch9090: "b2cb58c2-31a8-4759-8382-2e84e4fd2f99",
  pigeon: "8d7aea6f-1d09-45f2-9d00-c78c2f457dcb",
  frog: "83f4971a-7bfd-4595-a1f8-5aee7fb418f4",
  lizard: "a2f431a5-0515-4653-be81-1bf444a5f9d4",
  deepSquatHold: "441ba99c-177d-4361-83a6-2ef44b1266a6",
  armCircles: "cf5eb98b-f290-531b-b705-4f0198b78153",
  wallAngels: "6da4bbd4-3798-4fe8-b1bd-8f24c2f96304",
  threadTheNeedle: "19ccf04f-b3dd-426c-9125-da49fd3193d0",
  puppyPose: "71f380d9-69e1-416f-8084-f6531ce34f1c",
  sleeperStretch: "0213fb5d-524e-4994-8f8c-088ed1e09854",
  doorwayStretch: "afeb369a-976c-4899-81f5-f8e08c2ba6cb",
  reverseShoulder: "4d586a9a-2c02-44e8-ab68-97efe9197c95",
  shoulderFlexionWall: "2eae6b64-cb7a-4d84-8706-76a1df3fed03",
  thoracicRotation: "af675e30-b3fd-4f45-8aeb-203bbfb4bb48",
  openBook: "7adf060f-84ee-4d2d-942b-51500081d5b9",
  kneelingSpineWave: "8db34c00-a5a4-4581-99e7-97b274127134",
  childsPose: "91c1986f-e50d-50e2-a9b8-f98ead9c1235",
  cobra: "d1ffba45-217f-4f78-a5ec-50403804f6c9",
  lyingSpinalTwist: "0de08369-3372-42d7-af39-93a851dc7a42",
  happyBaby: "047f0e12-d4ad-4c80-b753-5d380eb5104f",
  hamstringScoops: "c766fdd5-6df6-481f-82d8-7ddbaf2ec870",
  standingToeTouches: "2103fed7-79ea-541c-a90c-1ab1cb5d2744",
  kneelingHamstring: "c717823b-8e5e-425f-9a55-8e6bf04de1d0",
  downwardDog: "2bacf0fa-49b1-4e61-a121-24c2e83e503f",
  seatedForwardFold: "453ce549-679e-4e6d-9906-5df478be1a03",
  lyingHamstring: "8d2af885-1446-40dd-a5fe-dc2a43064d2c",
  ragDoll: "34f47b09-6ac3-457c-a6da-ad091a74c45e",
  wideLegForwardFold: "a2c59c46-f3e7-4286-beb7-ce2410163f97",
  wristCircles: "eba8b714-b6b5-5cca-b897-5856d85fd594",
  wristRocks: "76a13153-dfe7-48b8-bb00-1bf3ac232b40",
  kneelingWristExtension: "af6bcf14-920d-418e-a75b-9629c4f7472d",
  kneelingWristFlexion: "463d3b28-074f-4c27-8159-47570f28106b",
  wristExtensionFingersDown: "74b80a1c-1949-4ec3-80f9-61a07608215f",
  forearmStretch: "09f793cd-1806-4406-9e30-f81cff4f8bde",
  sideWristPull: "3bc2415f-052b-5d4d-a6b8-ca25c38fee9b",
  worldsGreatest: "75f01611-ec7d-576a-98c5-d8119ead2dec",
};

/** Seconds, each side when per side */
const d = (exerciseId: string, seconds: number): MobilityDrill => ({ exerciseId, seconds });

export const MOBILITY_ROUTINES: MobilityRoutine[] = [
  {
    key: "hips",
    title: "Hips",
    focus: "Hip flexors, glutes, adductors",
    drills: [
      d(ID.catCow, 30),
      d(ID.couchStretch, 60),
      d(ID.hipSwitch9090, 30),
      d(ID.pigeon, 60),
      d(ID.frog, 60),
      d(ID.lizard, 45),
      d(ID.deepSquatHold, 60),
    ],
  },
  {
    key: "shoulders",
    title: "Shoulders",
    focus: "Overhead reach, rotation, chest",
    drills: [
      d(ID.armCircles, 30),
      d(ID.wallAngels, 30),
      d(ID.threadTheNeedle, 45),
      d(ID.puppyPose, 60),
      d(ID.sleeperStretch, 45),
      d(ID.doorwayStretch, 45),
      d(ID.reverseShoulder, 45),
      d(ID.shoulderFlexionWall, 60),
    ],
  },
  {
    key: "spine",
    title: "Spine",
    focus: "Upper back turn, bend and extend",
    drills: [
      d(ID.catCow, 30),
      d(ID.kneelingSpineWave, 30),
      d(ID.thoracicRotation, 30),
      d(ID.openBook, 30),
      d(ID.childsPose, 60),
      d(ID.cobra, 45),
      d(ID.lyingSpinalTwist, 45),
      d(ID.happyBaby, 45),
    ],
  },
  {
    key: "hamstrings",
    title: "Hamstrings",
    focus: "Toward a pike fold",
    drills: [
      d(ID.hamstringScoops, 30),
      d(ID.standingToeTouches, 45),
      d(ID.kneelingHamstring, 60),
      d(ID.downwardDog, 45),
      d(ID.seatedForwardFold, 60),
      d(ID.lyingHamstring, 45),
      d(ID.wideLegForwardFold, 45),
      d(ID.ragDoll, 45),
    ],
  },
  {
    key: "wrists",
    title: "Wrists",
    focus: "Before handstands and planche",
    drills: [
      d(ID.wristCircles, 30),
      d(ID.wristRocks, 30),
      d(ID.kneelingWristExtension, 30),
      d(ID.kneelingWristFlexion, 30),
      d(ID.wristExtensionFingersDown, 20),
      d(ID.forearmStretch, 20),
      d(ID.sideWristPull, 20),
    ],
  },
  {
    key: "full",
    title: "Full body",
    focus: "Every big joint, slow",
    drills: [
      d(ID.worldsGreatest, 30),
      d(ID.catCow, 30),
      d(ID.downwardDog, 45),
      d(ID.couchStretch, 45),
      d(ID.pigeon, 45),
      d(ID.threadTheNeedle, 30),
      d(ID.puppyPose, 45),
      d(ID.cobra, 45),
      d(ID.seatedForwardFold, 60),
      d(ID.frog, 45),
      d(ID.lyingSpinalTwist, 30),
      d(ID.deepSquatHold, 60),
      d(ID.wristRocks, 30),
      d(ID.childsPose, 60),
    ],
  },
];

/** The routine made from it, e.g. "Hips mobility" */
export const mobilityTitle = (routine: MobilityRoutine) => `${routine.title} mobility`;

type KindOf = (exerciseId: string) => { perSide: boolean } | undefined;

/** A drill's whole time: a per-side drill's seconds cover both sides */
const totalSeconds = (drill: MobilityDrill, perSide = false) => drill.seconds * (perSide ? 2 : 1);

/** "30 s", "30 s each side" */
export const mobilityTarget = (drill: MobilityDrill, perSide = false) =>
  `${drill.seconds} s${perSide ? " each side" : ""}`;

/**
 * Roughly how long it takes: each drill's time (both sides, with the switch between them, 1–5 s)
 * and 10 s to change over
 */
export const mobilityMinutes = (routine: Pick<MobilityRoutine, "drills">, kindOf: KindOf) => {
  const seconds = routine.drills.reduce((sum, drill) => {
    const perSide = kindOf(drill.exerciseId)?.perSide;
    const switchSec = perSide ? switchSecondsOf(drill.exerciseId) : 0;
    return sum + totalSeconds(drill, perSide) + switchSec + 10;
  }, 0);
  return Math.max(1, Math.round(seconds / 60));
};

/** A preset Play made from a routine, known by its title, e.g. "Hips mobility" */
export const isMobilityPreset = (preset?: { title: string }) =>
  !!preset && MOBILITY_ROUTINES.some(r => mobilityTitle(r) === preset.title);

/**
 * Its drills as the routine's rows: timed Main rows, one set each, in order, with no rest (the
 * timer's own break runs between them). A drill missing from the library is left out.
 */
export const mobilityRows = (
  routine: MobilityRoutine,
  presetId: number,
  kindOf: KindOf
): TemplateItemInput[] =>
  routine.drills
    .filter(drill => kindOf(drill.exerciseId))
    .map((drill, position) => {
      const seconds = totalSeconds(drill, kindOf(drill.exerciseId)!.perSide);
      return {
        presetId,
        exerciseId: drill.exerciseId,
        section: "main",
        position,
        supersetGroup: null,
        sets: 1,
        targetMin: seconds,
        targetMax: seconds,
        restSec: null,
        note: null,
        loadKg: null,
        setLoadsKg: null,
        bands: null,
        timed: true,
      };
    });

/**
 * The routine an earlier Play made: a preset not archived with the routine's title. One the user
 * renamed or archived isn't it, so Play makes a fresh one.
 */
export const findMobilityPreset = <P extends { title: string; archived: boolean }>(
  presets: P[],
  routine: MobilityRoutine
) => presets.find(p => !p.archived && p.title === mobilityTitle(routine));
