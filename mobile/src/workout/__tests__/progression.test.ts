import { describe, expect, it } from "@jest/globals";
import { bumpReason, bumpRows, capRows, goalTop, heldBump, heldReason, heldSet, startingRows } from "../progression";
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
    expect(out?.kinds).toEqual(["kg"]);
    expect(out?.rows.map(r => [r?.segments[0].loadKg, r?.segments[0].reps])).toEqual([[17.5, 6], [17.5, 6], [17.5, 6]]);
  });
  it("doesn't step kg planned over last time's bodyweight sets (Use on add weight did)", () => {
    const bodyweight = [row({ reps: 10 }), row({ reps: 10 }), row({ reps: 10 })];
    const planned = [row({ reps: 10, loadKg: 1 }), row({ reps: 10, loadKg: 1 }), row({ reps: 10, loadKg: 1 })];
    expect(bumpRows({ ...base, last: entry(bodyweight), rows: planned })).toBeNull();
  });
  it("doesn't step a band planned over last time's sets without one", () => {
    const bodyweight = [row({ reps: 10 }), row({ reps: 10 }), row({ reps: 10 })];
    const planned = bodyweight.map(() => row({ reps: 10, bands: band("mid") }));
    expect(bumpRows({ ...base, last: entry(bodyweight), rows: planned })).toBeNull();
  });
  it("doesn't bump when one set missed targetMax", () => {
    const missed = [...hit.slice(0, 2), row({ reps: 9, loadKg: 15 })];
    expect(bumpRows({ ...base, last: entry(missed), rows: missed })).toBeNull();
  });
  it("doesn't bump with fewer working sets than planned", () => {
    expect(bumpRows({ ...base, last: entry(hit.slice(0, 2)), rows: hit })).toBeNull();
  });
  it("never bumps a timed row", () => {
    expect(bumpRows({ ...base, last: entry(hit), rows: hit, timed: true })).toBeNull();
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
    expect(out?.kinds).toEqual(["time"]);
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
  const sides = (l: Partial<SegmentDraft>, r: Partial<SegmentDraft>): SetDraft => ({
    warmup: false,
    segments: [
      { kind: "full", side: "left", reps: null, seconds: null, loadKg: null, bands: [], ...l },
      { kind: "full", side: "right", reps: null, seconds: null, loadKg: null, bands: [], ...r },
    ],
  });
  it("bumps both sides of a per-side reps set", () => {
    const sets = [sides({ reps: 10, loadKg: 20 }, { reps: 10, loadKg: 20 }), sides({ reps: 10, loadKg: 20 }, { reps: 10, loadKg: 20 })];
    const out = bumpRows({ ...base, targetMin: 8, last: entry(sets, 10, 2), rows: sets });
    expect(out?.rows.map(r => r?.segments.map(s => [s.loadKg, s.reps]))).toEqual([
      [[22.5, 8], [22.5, 8]],
      [[22.5, 8], [22.5, 8]],
    ]);
  });
  it("adds the time step to both sides of a per-side hold", () => {
    const sets = [sides({ seconds: 30 }, { seconds: 30 })];
    const out = bumpRows({ ...base, kind: "time", targetMin: 20, last: entry(sets, 30, 1), rows: sets });
    expect(out?.rows[0]?.segments.map(s => s.seconds)).toEqual([35, 35]);
  });
  it("keeps a drop segment's own reps", () => {
    const drop: SetDraft = {
      warmup: false,
      segments: [
        { kind: "full", side: "both", reps: 10, seconds: null, loadKg: 20, bands: [] },
        { kind: "full", side: "both", reps: 4, seconds: null, loadKg: 10, bands: [] },
      ],
    };
    const out = bumpRows({ ...base, last: entry([drop], 10, 1), rows: [drop] });
    expect(out?.rows[0]?.segments.map(s => [s.loadKg, s.reps])).toEqual([[22.5, 6], [10, 4]]);
  });
  it("lightens a rated band only to a rated band, an unrated one only to an unrated one", () => {
    const mixed: BandInfo[] = [
      { id: "red", name: "Red", assistKg: 5, strength: "medium" },
      { id: "old", name: "Old", assistKg: null, strength: "extra_heavy" },
      { id: "oldLight", name: "Old light", assistKg: null, strength: "light" },
    ];
    const red = [row({ reps: 10, bands: band("red") })];
    expect(bumpRows({ ...base, bands: mixed, last: entry(red, 10, 1), rows: red })?.rows[0]?.segments[0].bands).toEqual([]);
    const old = [row({ reps: 10, bands: band("old") })];
    expect(bumpRows({ ...base, bands: mixed, last: entry(old, 10, 1), rows: old })?.rows[0]?.segments[0].bands).toEqual(band("oldLight"));
  });
  it("doesn't bump a reps row with 0 kg and no band", () => {
    const zero = [row({ reps: 10, loadKg: 0 })];
    expect(bumpRows({ ...base, last: entry(zero, 10, 1), rows: zero })).toBeNull();
  });
  it("bumps each row by its own kind: a band row gets lighter, a kg row heavier", () => {
    const rows = [row({ reps: 15, bands: band("mid") }), row({ reps: 20, loadKg: 10 }), row({ reps: 21, loadKg: 6 })];
    const out = bumpRows({ ...base, last: entry(rows, 12, 3), rows });
    expect(out?.kinds).toEqual(["band", "kg"]);
    expect(out?.rowKinds).toEqual(["band", "kg", "kg"]);
    expect(out?.rows[0]?.segments[0]).toMatchObject({ bands: band("light"), reps: 6 });
    expect(out?.rows[1]?.segments[0]).toMatchObject({ loadKg: 12.5, reps: 6 });
    expect(out?.rows[2]?.segments[0]).toMatchObject({ loadKg: 8.5, reps: 6 });
  });
  it("leaves a plain bodyweight row as it is next to a bumped kg row", () => {
    const rows = [row({ reps: 10, loadKg: 15 }), row({ reps: 10 })];
    const out = bumpRows({ ...base, last: entry(rows, 10, 2), rows });
    expect(out?.rowKinds).toEqual(["kg", null]);
    expect(out?.rows[1]).toBe(rows[1]);
  });
  it("ignores warm-ups when checking", () => {
    const withWarmup = [{ ...row({ reps: 5, loadKg: 5 }), warmup: true }, ...hit];
    expect(bumpRows({ ...base, last: entry(withWarmup), rows: hit })?.kinds).toEqual(["kg"]);
  });
});

describe("bumpReason", () => {
  it("says what changed and what was hit", () => {
    const hit = [row({ reps: 10, loadKg: 15 }), row({ reps: 10, loadKg: 15 })];
    expect(bumpReason(["kg"], hit, "reps", 2.5, 5)).toBe("▲ +2.5 kg — you hit 10, 10 last time");
    expect(bumpReason(["band"], hit, "reps", 2.5, 5)).toBe("▲ Lighter band — you hit 10, 10 last time");
    expect(bumpReason(["time"], [row({ seconds: 30 })], "time", 2.5, 5)).toBe("▲ +5 s — you hit 30 s last time");
  });
  it("names every change when rows stepped up in different ways", () => {
    const hit = [row({ reps: 15, bands: band("mid") }), row({ reps: 20, loadKg: 10 })];
    expect(bumpReason(["band", "kg"], hit, "reps", 2.5, 5)).toBe("▲ Lighter band, +2.5 kg — you hit 15, 20 last time");
  });
});

describe("reps in reserve holds the load (roadmap 35)", () => {
  const hit = [row({ reps: 10, loadKg: 15 }), row({ reps: 10, loadKg: 15 }), row({ reps: 10, loadKg: 15 })];
  const base = { kind: "reps" as const, targetMin: 6, ...step, bands };
  const withReserves = (reserves: (number | null)[], sets = hit) => ({ ...entry(sets), reserves });

  it("a set with 0 left at the top holds: no bump, and the first such set's number", () => {
    const last = withReserves([2, 0, 0]);
    expect(bumpRows({ ...base, last, rows: hit })).toBeNull();
    expect(heldSet(last, "reps")).toBe(2);
  });
  it("1–3 left or unanswered bump as before", () => {
    for (const r of [[1, 2, 3], [null, null, null], [3, 3, 3]]) {
      const last = withReserves(r);
      expect(bumpRows({ ...base, last, rows: hit })?.kinds).toEqual(["kg"]);
      expect(heldSet(last, "reps")).toBeNull();
    }
  });
  it("isn't held when the top wasn't reached: there was no bump to hold", () => {
    const missed = [...hit.slice(0, 2), row({ reps: 9, loadKg: 15 })];
    expect(heldSet(withReserves([0, 0, 0], missed), "reps")).toBeNull();
  });
  it("counts work sets only: a warm-up doesn't shift the number", () => {
    const sets = [{ ...row({ reps: 5, loadKg: 5 }), warmup: true }, ...hit];
    expect(heldSet(withReserves([1, 1, 0], sets), "reps")).toBe(3);
  });
  it("holds a hold too", () => {
    const holds = [row({ seconds: 30 }), row({ seconds: 30 }), row({ seconds: 30 })];
    const last = { ...entry(holds, 30), reserves: [0, 1, 1] };
    expect(bumpRows({ ...base, kind: "time", last, rows: holds })).toBeNull();
    expect(heldSet(last, "time")).toBe(1);
  });
  it("shows held only where a bump was coming: plain bodyweight reps have none", () => {
    expect(heldBump({ ...base, last: withReserves([1, 0, 1]), rows: hit })).toBe(2);
    const plain = [row({ reps: 10 }), row({ reps: 10 }), row({ reps: 10 })];
    expect(heldBump({ ...base, last: withReserves([1, 0, 1], plain), rows: plain })).toBeNull();
    expect(heldBump({ ...base, last: withReserves([1, 1, 1]), rows: hit })).toBeNull();
  });
  it("says why on the card", () => {
    expect(heldReason(3)).toBe("= Same as last time — set 3 had nothing left");
  });
});

describe("capRows", () => {
  it("caps a row's reps at the goal's top", () => {
    const rows = capRows([row({ reps: 15 }), row({ reps: 12 }), row({ reps: 9 }), null], "reps", 8, 12);
    expect(rows.map(r => r?.segments[0].reps ?? null)).toEqual([12, 12, 9, null]);
  });

  it("leaves a row at or under the top as the same row", () => {
    const at = row({ reps: 12 });
    expect(capRows([at], "reps", 8, 12)[0]).toBe(at);
  });

  it("caps a hold's seconds, not its reps", () => {
    const rows = capRows([row({ seconds: 45, reps: 20 })], "time", 20, 30);
    expect(rows[0]?.segments[0]).toMatchObject({ seconds: 30, reps: 20 });
  });

  it("caps each side of a per-side set", () => {
    const perSide: SetDraft = {
      warmup: false,
      segments: [
        { kind: "full", side: "left", reps: 14, seconds: null, loadKg: null, bands: [] },
        { kind: "full", side: "right", reps: 11, seconds: null, loadKg: null, bands: [] },
      ],
    };
    expect(capRows([perSide], "reps", 8, 12)[0]?.segments.map(s => s.reps)).toEqual([12, 11]);
  });

  it("has no top without a range, or for an open goal", () => {
    const high = [row({ reps: 15 })];
    expect(capRows(high, "reps", 12, 12)).toBe(high);
    expect(capRows(high, "reps", null, null)).toBe(high);
    expect(capRows(high, "reps", 8, 999)).toBe(high);
    expect(goalTop("distance", 1, 5)).toBeNull();
  });
});
