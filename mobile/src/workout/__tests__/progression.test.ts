import { describe, expect, it } from "@jest/globals";
import { bumpReason, bumpRows, startingRows } from "../progression";
import type { BandInfo } from "../progress/types";
import type { HistoryEntry, SegmentDraft, SetDraft } from "../types";

const bands: BandInfo[] = [
  { id: "light", name: "Light", assistKg: 10, strength: "light" },
  { id: "mid", name: "Mid", assistKg: 20, strength: "medium" },
  { id: "heavy", name: "Heavy", assistKg: 35, strength: "heavy" },
];
const byId = new Map(bands.map(b => [b.id, b]));
const band = (...ids: string[]) => ids.map(equipmentId => ({ equipmentId, wraps: 1 as const }));
const row = (p: Partial<SegmentDraft>): SetDraft => ({
  warmup: false,
  segments: [{ kind: "full", side: "both", reps: null, seconds: null, loadKg: null, bands: [], ...p }],
});
const entry = (sets: SetDraft[], targetMax: number | null = 10, plannedSets = 3): HistoryEntry => ({
  workoutExerciseId: "we-last", presetId: 1, startedAt: "2025-12-01T08:00:00.000Z", sets, targetMax, plannedSets,
});
const step = { loadStepKg: 2.5, timeStepSec: 5 };

describe("startingRows", () => {
  it("keeps last time's heavier kg over the preset's", () => {
    const rows = startingRows([row({ reps: 8, loadKg: 15 })], 1, 12.5, null, null, byId);
    expect(rows[0]?.segments[0].loadKg).toBe(15);
  });
  it("uses the preset's kg when it is heavier", () => {
    const rows = startingRows([row({ reps: 8, loadKg: 10 })], 1, 12.5, null, null, byId);
    expect(rows[0]?.segments[0].loadKg).toBe(12.5);
  });
  it("keeps last time's lighter band over the preset's", () => {
    const rows = startingRows([row({ reps: 8, bands: band("light") })], 1, null, null, [["heavy"]], byId);
    expect(rows[0]?.segments[0].bands.map(b => b.equipmentId)).toEqual(["light"]);
  });
  it("uses the preset's kind when last time was the other kind", () => {
    const rows = startingRows([row({ reps: 8, loadKg: 10 })], 1, null, null, [["mid"]], byId);
    expect(rows[0]?.segments[0]).toMatchObject({ loadKg: null, bands: band("mid") });
  });
});

describe("bumpRows", () => {
  const hit = [row({ reps: 10, loadKg: 15 }), row({ reps: 10, loadKg: 15 }), row({ reps: 10, loadKg: 15 })];
  const base = { kind: "reps" as const, targetMin: 6, ...step, bands };

  it("adds the kg step and resets reps to targetMin", () => {
    const out = bumpRows({ ...base, last: entry(hit), rows: hit });
    expect(out?.kind).toBe("kg");
    expect(out?.rows.map(r => [r?.segments[0].loadKg, r?.segments[0].reps])).toEqual([[17.5, 6], [17.5, 6], [17.5, 6]]);
  });
  it("doesn't bump when one set missed targetMax", () => {
    const missed = [...hit.slice(0, 2), row({ reps: 9, loadKg: 15 })];
    expect(bumpRows({ ...base, last: entry(missed), rows: missed })).toBeNull();
  });
  it("doesn't bump with fewer working sets than planned", () => {
    expect(bumpRows({ ...base, last: entry(hit.slice(0, 2)), rows: hit })).toBeNull();
  });
  it("doesn't bump without targets (Notion entries)", () => {
    expect(bumpRows({ ...base, last: entry(hit, null), rows: hit })).toBeNull();
  });
  it("doesn't bump plain bodyweight reps", () => {
    const plain = [row({ reps: 10 }), row({ reps: 10 }), row({ reps: 10 })];
    expect(bumpRows({ ...base, last: entry(plain), rows: plain })).toBeNull();
  });
  it("moves one band to the next lighter, and the lightest to none", () => {
    const mid = [row({ reps: 10, bands: band("mid") })];
    expect(bumpRows({ ...base, last: entry(mid, 10, 1), rows: mid })?.rows[0]?.segments[0].bands).toEqual(band("light"));
    const light = [row({ reps: 10, bands: band("light") })];
    expect(bumpRows({ ...base, last: entry(light, 10, 1), rows: light })?.rows[0]?.segments[0].bands).toEqual([]);
  });
  it("drops the weakest band of several", () => {
    const two = [row({ reps: 10, bands: band("heavy", "light") })];
    expect(bumpRows({ ...base, last: entry(two, 10, 1), rows: two })?.rows[0]?.segments[0].bands).toEqual(band("heavy"));
  });
  it("adds the time step to a hold", () => {
    const holds = [row({ seconds: 30 }), row({ seconds: 30 })];
    const out = bumpRows({ ...base, kind: "time", targetMin: 20, last: entry(holds, 30, 2), rows: holds });
    expect(out?.kind).toBe("time");
    expect(out?.rows.map(r => r?.segments[0].seconds)).toEqual([35, 35]);
  });
  it("judges a per-side set by its weaker side", () => {
    const sides = (l: number, r: number) => ({
      warmup: false,
      segments: [
        { kind: "full" as const, side: "left" as const, reps: l, seconds: null, loadKg: 8, bands: [] },
        { kind: "full" as const, side: "right" as const, reps: r, seconds: null, loadKg: 8, bands: [] },
      ],
    });
    const sets = [sides(10, 9)];
    expect(bumpRows({ ...base, last: entry(sets, 10, 1), rows: sets })).toBeNull();
  });
  it("ignores warm-ups when checking", () => {
    const withWarmup = [{ ...row({ reps: 5, loadKg: 5 }), warmup: true }, ...hit];
    expect(bumpRows({ ...base, last: entry(withWarmup), rows: hit })?.kind).toBe("kg");
  });
});

describe("bumpReason", () => {
  it("says what changed and what was hit", () => {
    const hit = [row({ reps: 10, loadKg: 15 }), row({ reps: 10, loadKg: 15 })];
    expect(bumpReason("kg", hit, "reps", 2.5, 5)).toBe("▲ +2.5 kg — you hit 10, 10 last time");
    expect(bumpReason("band", hit, "reps", 2.5, 5)).toBe("▲ Lighter band — you hit 10, 10 last time");
    expect(bumpReason("time", [row({ seconds: 30 })], "time", 2.5, 5)).toBe("▲ +5 s — you hit 30 s last time");
  });
});
