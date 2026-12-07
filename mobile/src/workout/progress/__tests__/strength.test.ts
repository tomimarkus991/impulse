import { describe, expect, it } from "@jest/globals";
import { fillBodyweight, setScore } from "../strength";
import type { BandInfo, ProgressSet } from "../types";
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
