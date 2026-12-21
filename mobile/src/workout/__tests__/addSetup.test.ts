import { describe, expect, it } from "@jest/globals";
import { plansLoad, startSetup, type RoutineSetup } from "../addSetup";
import { DEFAULT_REST_SEC } from "../restInput";
import type { HistoryEntry, SetDraft } from "../types";

const routine = (over: Partial<RoutineSetup>): RoutineSetup => ({
  presetId: 1,
  section: "main",
  trainedAt: null,
  sets: 4,
  targetMin: 5,
  targetMax: 8,
  restSec: 120,
  loadKg: 10,
  setLoadsKg: null,
  bands: null,
  ...over,
});

const set = (
  reps: number | null,
  loadKg: number | null,
  warmup = false,
  seconds: number | null = null
): SetDraft => ({
  warmup,
  segments: [{ kind: "full", side: "both", reps, seconds, loadKg, bands: [] }],
});
const entry = (sets: SetDraft[]): HistoryEntry => ({
  workoutExerciseId: "we",
  presetId: 1,
  startedAt: "2026-12-01T10:00:00Z",
  sets,
});

const base = { kind: "reps" as const, presetId: 9, section: "main", routines: [], last: null };

describe("startSetup", () => {
  it("copies the routine trained most recently", () => {
    const got = startSetup({
      ...base,
      routines: [
        routine({ presetId: 1, trainedAt: "2026-11-01", sets: 3 }),
        routine({ presetId: 2, trainedAt: "2026-12-01", sets: 5, bands: '[["b"]]' }),
        routine({ presetId: 3, trainedAt: null, sets: 2 }),
      ],
    });
    expect(got).toEqual({
      sets: 5,
      targetMin: 5,
      targetMax: 8,
      restSec: 120,
      loadKg: 10,
      setLoadsKg: null,
      bands: '[["b"]]',
    });
  });

  it("prefers a copy in this routine", () => {
    const got = startSetup({
      ...base,
      routines: [
        routine({ presetId: 2, trainedAt: "2026-12-01", sets: 5 }),
        routine({ presetId: 9, sets: 2 }),
      ],
    });
    expect(got.sets).toBe(2);
  });

  it("uses a routine over last time's sets", () => {
    const got = startSetup({ ...base, routines: [routine({})], last: entry([set(12, 0)]) });
    expect(got.sets).toBe(4);
  });

  it("falls back to last workout's work sets, reps range and kg", () => {
    const got = startSetup({
      ...base,
      last: entry([set(10, 0, true), set(8, 12.5), set(7, 12.5), set(6, 12.5)]),
    });
    expect(got).toEqual({
      sets: 3,
      targetMin: 6,
      targetMax: 8,
      restSec: DEFAULT_REST_SEC,
      loadKg: 12.5,
      setLoadsKg: null,
      bands: null,
    });
  });

  it("takes seconds as a timed exercise's target", () => {
    const got = startSetup({
      ...base,
      kind: "time",
      last: entry([set(null, null, false, 30), set(null, null, false, 45)]),
    });
    expect([got.targetMin, got.targetMax]).toEqual([30, 45]);
  });

  it("starts at 3 × 8–12 without history", () => {
    expect(startSetup(base)).toEqual({
      sets: 3,
      targetMin: 8,
      targetMax: 12,
      restSec: DEFAULT_REST_SEC,
      loadKg: null,
      setLoadsKg: null,
      bands: null,
    });
  });

  it("starts a duration exercise (a sport in minutes) at one set without rest, like distance", () => {
    for (const kind of ["duration", "distance"] as const) {
      expect(startSetup({ ...base, kind })).toMatchObject({ sets: 1, restSec: null });
    }
  });

  it("keeps no rest for a duration exercise from last time's sets", () => {
    expect(
      startSetup({ ...base, kind: "duration", last: entry([set(null, null), set(null, null)]) })
    ).toMatchObject({ sets: 2, restSec: null });
  });

  it("into Warm-up: only a Warm-up row counts, and no rest", () => {
    const warm = { ...base, section: "warmup" };
    expect(startSetup({ ...warm, routines: [routine({})], last: entry([set(8, 10)]) })).toEqual({
      sets: 1,
      targetMin: null,
      targetMax: null,
      restSec: null,
      loadKg: null,
      setLoadsKg: null,
      bands: null,
    });
    expect(
      startSetup({
        ...warm,
        routines: [routine({ section: "warmup", sets: 2, targetMin: 10, targetMax: 10 })],
      })
    ).toMatchObject({ sets: 2, targetMin: 10, restSec: null });
  });
});

describe("plansLoad", () => {
  it("plans kg for reps and holds, bodyweight or not", () => {
    expect(plansLoad("reps", "bodyweight")).toBe(true);
    expect(plansLoad("time", "external")).toBe(true);
  });

  it("plans no kg for a distance, or a bodyweight duration like a sport", () => {
    expect(plansLoad("distance", "external")).toBe(false);
    expect(plansLoad("duration", "bodyweight")).toBe(false);
  });

  it("keeps kg for a weighted duration (a sled push)", () => {
    expect(plansLoad("duration", "external")).toBe(true);
  });
});
