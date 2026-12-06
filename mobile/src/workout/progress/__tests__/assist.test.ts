import { describe, expect, it } from "@jest/globals";
import { bandAssist, setValues } from "../assist";
import type { BandInfo } from "../types";
import type { SegmentDraft } from "../../types";

const bands = new Map<string, BandInfo>([
  ["red", { id: "red", name: "Red", assistKg: 15, strength: "medium" }],
  ["green", { id: "green", name: "Green", assistKg: 25, strength: "heavy" }],
  ["old", { id: "old", name: "Old", assistKg: null, strength: "extra_heavy" }],
]);
const seg = (p: Partial<SegmentDraft>): SegmentDraft => ({
  kind: "full", side: "both", reps: null, seconds: null, loadKg: null, bands: [], ...p,
});
const band = (...ids: string[]) => ids.map(equipmentId => ({ equipmentId, wraps: 1 as const }));

describe("bandAssist", () => {
  it("sums several bands", () => {
    expect(bandAssist(band("red", "green"), bands)).toBe(40);
  });
  it("ranks a band without assistKg below any rated band, by strength", () => {
    expect(bandAssist(band("old"), bands)).toBeLessThan(bandAssist(band("red"), bands)!);
    expect(bandAssist(band("old"), bands)).toBe(0.04);
  });
  it("is null without bands", () => {
    expect(bandAssist([], bands)).toBeNull();
  });
});

describe("setValues", () => {
  it("takes added kg from a full segment with reps", () => {
    expect(setValues([seg({ reps: 3, loadKg: 22.5 })], bands).kg).toBe(22.5);
  });
  it("ignores kg of 0 or less, and partial or negative segments", () => {
    const v = setValues(
      [seg({ reps: 5, loadKg: 0 }), seg({ kind: "partial", reps: 4, loadKg: 30 }),
       seg({ kind: "negative", reps: 2, loadKg: 40 })],
      bands
    );
    expect(v.kg).toBeNull();
    expect(v.reps).toBe(5);
  });
  it("counts reps only without band and kg", () => {
    expect(setValues([seg({ reps: 8, bands: band("red") })], bands).reps).toBeNull();
    expect(setValues([seg({ reps: 8, loadKg: 5 })], bands).reps).toBeNull();
  });
  it("takes the least assistance and its bands", () => {
    const v = setValues([seg({ reps: 5, bands: band("green") }), seg({ reps: 3, bands: band("red") })], bands);
    expect(v.assist).toBe(15);
    expect(v.bandIds).toEqual(["red"]);
    expect(v.banded).toBe(true);
    expect(v.noBand).toBe(false);
  });
  it("uses the weaker side of a per-side set", () => {
    const v = setValues([seg({ side: "left", reps: 6 }), seg({ side: "right", reps: 5 })], bands);
    expect(v.reps).toBe(5);
  });
  it("calls a per-side set no-band only when both sides are", () => {
    const v = setValues([seg({ side: "left", reps: 5 }), seg({ side: "right", reps: 5, bands: band("red") })], bands);
    expect(v.noBand).toBe(false);
    expect(v.banded).toBe(true);
    expect(setValues([seg({ side: "left", reps: 5 }), seg({ side: "right", reps: 5 })], bands).noBand).toBe(true);
  });
  it("has no per-side value when one side is missing", () => {
    expect(setValues([seg({ side: "left", reps: 6 })], bands).reps).toBeNull();
  });
  it("counts seconds for holds", () => {
    expect(setValues([seg({ seconds: 18 })], bands).seconds).toBe(18);
  });
});
