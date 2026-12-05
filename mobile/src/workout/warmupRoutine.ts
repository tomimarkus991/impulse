/**
 * The ready-made Warm-up routine: about ten minutes from the library's warm-up exercises, one
 * set each in the routine's Warm-up section. A fresh install gets it with the starter presets
 * (app/_layout.tsx); phones that already had presets got it from migration
 * 0025_warmup_preset.sql, which lists the same rows.
 */
export const WARMUP_TITLE = "Warm-up";
export const WARMUP_COLOR = "#0F766E";

/** Reps for rep exercises, seconds for timed ones. */
export const WARMUP_ROUTINE: { exerciseId: string; target: number }[] = [
  { exerciseId: "f888b7fd-896a-4507-8cd0-af2029359894", target: 60 }, // Jumping jacks
  { exerciseId: "cf5eb98b-f290-531b-b705-4f0198b78153", target: 30 }, // Arm Circles
  { exerciseId: "6b5e9cbe-b1fb-4b46-b959-c38307d63a37", target: 30 }, // Arm swings
  { exerciseId: "76a13153-dfe7-48b8-bb00-1bf3ac232b40", target: 30 }, // Wrist rocks
  { exerciseId: "69d8661b-9ba3-442e-bc31-ea51444fdb6c", target: 10 }, // Scapular pull-up
  { exerciseId: "a51af237-ef56-4aa7-8f58-c77de89491b4", target: 10 }, // Band shoulder dislocates
  { exerciseId: "d2553d20-2456-4a96-8503-b5e82518fad3", target: 10 }, // Leg swings (front to back)
  { exerciseId: "ebc1a362-6df5-4fc5-8938-16308224fc42", target: 10 }, // Leg swings (side to side)
  { exerciseId: "7ed9ac71-2141-4f74-b199-56e204046d61", target: 8 }, // Squat to stand
  { exerciseId: "75f01611-ec7d-576a-98c5-d8119ead2dec", target: 60 }, // World's Greatest Stretch
];

/** "Warm-up", "Warmup" and "Warm up": a routine for warming up. */
export const isWarmupName = (presetTitle: string) =>
  /^warm[\s-]?up$/.test(presetTitle.trim().toLowerCase());

/** The routine's template rows for a preset. */
export const warmupTemplateRows = (presetId: number, newId: () => string) =>
  WARMUP_ROUTINE.map(({ exerciseId, target }, position) => ({
    id: newId(),
    presetId,
    exerciseId,
    position,
    section: "warmup",
    supersetGroup: null,
    sets: 1,
    targetMin: target,
    targetMax: target,
    restSec: null,
    note: null,
    loadKg: null,
    setLoadsKg: null,
    bands: null,
  }));
