import { describe, expect, it } from "@jest/globals";
import { bestOneRms, fillBodyweight, setOneRm, setScore } from "../strength";
import type { BandInfo, ProgressExercise, ProgressSet } from "../types";
import type { SegmentDraft } from "../../types";

const bands = new Map<string, BandInfo>([
  ["red", { id: "red", name: "Red", assistKg: 15, strength: "medium" }],
  ["plain", { id: "plain", name: "Plain", assistKg: null, strength: "light" }],
]);
const seg = (p: Partial<SegmentDraft>): SegmentDraft => ({
  kind: "full", side: "both", reps: null, seconds: null, loadKg: null, bands: [], ...p,
});
const set = (segments: SegmentDraft[], bodyweightKg: number | null = 80) => ({ segments, bodyweightKg });

describe("setScore", () => {
  it("is bodyweight plus added kg, times 1 + reps / 30", () => {
    expect(setScore(set([seg({ reps: 10 })]), "bodyweight", bands)).toBeCloseTo(80 * (1 + 10 / 30));
    expect(setScore(set([seg({ reps: 8, loadKg: 1 })]), "bodyweight", bands)).toBeCloseTo(81 * (1 + 8 / 30));
  });
  it("rates a heavier set with fewer reps above a lighter one", () => {
    const heavier = setScore(set([seg({ reps: 8, loadKg: 5 })]), "bodyweight", bands)!;
    const lighter = setScore(set([seg({ reps: 10 })]), "bodyweight", bands)!;
    expect(heavier).toBeGreaterThan(lighter);
  });
  it("takes band help off, but not an unrated band's", () => {
    expect(setScore(set([seg({ reps: 5, bands: [{ equipmentId: "red" }] as never })]), "bodyweight", bands))
      .toBeCloseTo(65 * (1 + 5 / 30));
    expect(setScore(set([seg({ reps: 5, bands: [{ equipmentId: "plain" }] as never })]), "bodyweight", bands))
      .toBeCloseTo(80 * (1 + 5 / 30));
  });
  it("counts only the held kg for a weighted exercise", () => {
    expect(setScore(set([seg({ reps: 5, loadKg: 60 })], null), "external", bands)).toBeCloseTo(70);
  });
  it("is null without bodyweight, reps or a full segment", () => {
    expect(setScore(set([seg({ reps: 10 })], null), "bodyweight", bands)).toBeNull();
    expect(setScore(set([seg({ seconds: 30 })]), "bodyweight", bands)).toBeNull();
    expect(setScore(set([seg({ kind: "negative" as never, reps: 5 })]), "bodyweight", bands)).toBeNull();
  });
  it("counts a per-side set's weaker side", () => {
    const s = set([seg({ side: "left", reps: 6 }), seg({ side: "right", reps: 3 })]);
    expect(setScore(s, "bodyweight", bands)).toBeCloseTo(80 * (1 + 3 / 30));
  });
});

describe("fillBodyweight", () => {
  const ps = (day: string, bodyweightKg: number | null): ProgressSet => ({
    setId: day, workoutId: day, exerciseId: "x", startedAt: `${day}T08:00:00.000Z`, source: "app",
    segments: [], bodyweightKg,
  });
  it("carries the last weigh-in forward and leaves earlier sets without one", () => {
    const out = fillBodyweight([ps("2026-01-01", null), ps("2026-01-02", 78), ps("2026-01-03", null), ps("2026-01-04", 80)]);
    expect(out.map(s => s.bodyweightKg)).toEqual([null, 78, 78, 80]);
  });
});

describe("setOneRm", () => {
  it("is the added kg for a bodyweight exercise: Pull-up +20 kg × 5 at 78 kg is +36", () => {
    expect(Math.round(setOneRm(set([seg({ reps: 5, loadKg: 20 })], 78), "bodyweight", bands)!)).toBe(36);
  });
  it("goes below zero when the band helps more than the reps add", () => {
    const v = setOneRm(set([seg({ reps: 1, bands: [{ equipmentId: "red" }] as never })], 78), "bodyweight", bands)!;
    expect(v).toBeCloseTo(63 * (1 + 1 / 30) - 78);
    expect(v).toBeLessThan(0);
  });
  it("is the total for a weighted exercise", () => {
    expect(setOneRm(set([seg({ reps: 5, loadKg: 60 })], 80), "external", bands)).toBeCloseTo(70);
  });
  it("is null when there is no score", () => {
    expect(setOneRm(set([seg({ reps: 5 })], null), "bodyweight", bands)).toBeNull();
  });
});

describe("bestOneRms", () => {
  const ex = (id: string, p: Partial<ProgressExercise> = {}): ProgressExercise => ({
    id, name: id, pattern: "x", kind: "reps", perSide: false, loadStyle: "bodyweight", ...p,
  });
  const exercises = new Map([
    ["pull", ex("pull")],
    ["dl", ex("dl", { loadStyle: "external" })],
    ["plank", ex("plank", { kind: "time" })],
    ["split", ex("split", { perSide: true })],
  ]);
  let n = 0;
  const ps = (exerciseId: string, day: string, segments: SegmentDraft[], bodyweightKg: number | null = null): ProgressSet => ({
    setId: `s${n++}`, workoutId: day, exerciseId, startedAt: `${day}T08:00:00.000Z`, source: "app",
    segments, bodyweightKg,
  });

  it("keeps each exercise's best across sessions", () => {
    const out = bestOneRms(
      [
        ps("pull", "2026-01-01", [seg({ reps: 5, loadKg: 20 })], 78),
        ps("pull", "2026-01-08", [seg({ reps: 3, loadKg: 10 })], 78),
        ps("dl", "2026-01-01", [seg({ reps: 5, loadKg: 90 })]),
        ps("dl", "2026-01-08", [seg({ reps: 3, loadKg: 100 })]),
      ],
      exercises,
      bands
    );
    expect(Math.round(out.get("pull")!)).toBe(36);
    expect(out.get("dl")).toBeCloseTo(110);
  });
  it("gives none for an exercise with settings", () => {
    const notch = { id: "notch", name: "Notch", type: "number" as const, unit: "notch", step: 1, harder: "higher" as const };
    const out = bestOneRms(
      [ps("belt", "2026-01-01", [seg({ reps: 8 })], 78)],
      new Map([["belt", ex("belt", { settings: [notch] })]]),
      bands
    );
    expect(out.has("belt")).toBe(false);
  });
  it("uses the bodyweight filled in from an earlier weigh-in", () => {
    const out = bestOneRms(
      fillBodyweight([
        ps("pull", "2026-01-01", [seg({ reps: 1 })], 78),
        ps("pull", "2026-01-08", [seg({ reps: 5, loadKg: 20 })]),
      ]),
      exercises,
      bands
    );
    expect(Math.round(out.get("pull")!)).toBe(36);
  });
  it("leaves out sets before the first weigh-in and time exercises", () => {
    const out = bestOneRms(
      [ps("pull", "2026-01-01", [seg({ reps: 5 })]), ps("plank", "2026-01-01", [seg({ seconds: 60, reps: 1 })], 78)],
      exercises,
      bands
    );
    expect(out.has("pull")).toBe(false);
    expect(out.has("plank")).toBe(false);
  });
  it("counts a per-side set's weaker side", () => {
    const out = bestOneRms(
      [ps("split", "2026-01-01", [seg({ side: "left", reps: 6, loadKg: 10 }), seg({ side: "right", reps: 3, loadKg: 10 })], 80)],
      exercises,
      bands
    );
    expect(out.get("split")).toBeCloseTo(90 * (1 + 3 / 30) - 80);
  });
});
