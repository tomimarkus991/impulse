import { describe, expect, it } from "@jest/globals";
import seed from "../../db/seed/exercises.json";
import { AREA_LABEL, MUSCLE_LABEL } from "../labels";
import type { BodyRow } from "../bodySpots";
import { SPOT_WARMUPS, soreAgo, soreSpots, spotWarmupFor } from "../spotWarmups";

const now = new Date(2026, 11, 12, 12);
const byId = new Map(seed.map(e => [e.id, e]));

const row = (extra: Partial<BodyRow> = {}): BodyRow => ({
  date: "2026-12-09",
  kind: "muscle",
  part: "traps",
  side: null,
  score: 3,
  reason: null,
  setId: null,
  workoutExerciseId: null,
  logId: null,
  logStatus: null,
  logLasted: null,
  logGoneOn: null,
  cause: null,
  workoutId: null,
  workoutTitle: null,
  ...extra,
});
const keys = (rows: BodyRow[], opts?: Parameters<typeof soreSpots>[2]) =>
  soreSpots(rows, now, opts).map(s => s.warmup.key);

describe("SPOT_WARMUPS", () => {
  it("uses 2 or 3 library exercises per spot, once each", () => {
    for (const w of SPOT_WARMUPS) {
      const ids = w.drills.map(d => d.exerciseId);
      expect([w.key, ids.length >= 2 && ids.length <= 3]).toEqual([w.key, true]);
      expect([w.key, new Set(ids).size]).toEqual([w.key, ids.length]);
      for (const id of ids) expect([w.key, id, byId.has(id)]).toEqual([w.key, id, true]);
    }
  });

  it("names real spots, each in one list only", () => {
    const spots = SPOT_WARMUPS.flatMap(w => w.spots);
    expect(new Set(spots).size).toBe(spots.length);
    for (const spot of spots) {
      const [kind, part] = spot.split(":");
      const labels: Record<string, string> = kind === "muscle" ? MUSCLE_LABEL : AREA_LABEL;
      expect([spot, part in labels]).toEqual([spot, true]);
    }
  });

  it("covers every joint area but the head: a headache gets no warm-up drills", () => {
    expect(spotWarmupFor({ kind: "joint", part: "head" })).toBeFalsy();
    for (const part of Object.keys(AREA_LABEL).filter(p => p !== "head"))
      expect([part, !!spotWarmupFor({ kind: "joint", part })]).toEqual([part, true]);
  });

  it("has the library names the neck drills were picked by", () => {
    const names = spotWarmupFor({ kind: "muscle", part: "traps" })!.drills.map(
      d => byId.get(d.exerciseId)!.name
    );
    expect(names).toEqual(["Neck half circles", "Levator scapulae stretch", "Side Neck Stretch"]);
  });
});

describe("spotWarmupFor", () => {
  it("shares one list between a muscle and its joint, and skips a spot without one", () => {
    expect(spotWarmupFor({ kind: "joint", part: "trapezius_neck" })?.key).toBe("neck");
    expect(spotWarmupFor({ kind: "muscle", part: "traps" })?.key).toBe("neck");
    expect(spotWarmupFor({ kind: "muscle", part: "biceps" })).toBeUndefined();
  });
});

describe("soreSpots", () => {
  it("fires on pain or feels-off in the last 14 days", () => {
    expect(keys([row({ date: "2026-11-28" })])).toEqual(["neck"]);
    expect(keys([row({ date: "2026-11-27" })])).toEqual([]);
    expect(keys([row({ reason: "off", logId: "l1", logStatus: "gone" })])).toEqual(["neck"]);
  });

  it("ignores what wasn't felt: protect, and a skipped exercise's off", () => {
    expect(keys([row({ reason: "protect" })])).toEqual([]);
    expect(keys([row({ reason: "off" })])).toEqual([]);
  });

  it("keeps an older body log that is still ongoing", () => {
    const old = { date: "2026-10-01", reason: "pain", logId: "l1" };
    expect(keys([row({ ...old, logStatus: "ongoing" })])).toEqual(["neck"]);
    expect(keys([row({ ...old, logStatus: "gone" })])).toEqual([]);
  });

  it("gives one card per list, ongoing first, then the latest", () => {
    const spots = soreSpots(
      [
        row({ kind: "joint", part: "trapezius_neck", date: "2026-12-10" }),
        row({ date: "2026-12-05" }),
        row({ kind: "joint", part: "knee", side: "left", date: "2026-12-11" }),
        row({ kind: "joint", part: "knee", side: "right", date: "2026-12-01" }),
        row({
          kind: "joint",
          part: "wrist",
          date: "2026-12-01",
          reason: "pain",
          logId: "l1",
          logStatus: "ongoing",
        }),
      ],
      now
    );
    expect(spots.map(s => [s.warmup.key, s.last, s.ongoing])).toEqual([
      ["wrist", "2026-12-01", true],
      ["knee", "2026-12-11", false],
      ["neck", "2026-12-10", false],
    ]);
  });

  it("leaves out drills the phone lacks or the routine has, and spots with none left", () => {
    const neck = spotWarmupFor({ kind: "muscle", part: "traps" })!.drills.map(d => d.exerciseId);
    const library = new Set(neck.slice(1));
    const [spot] = soreSpots([row()], now, { library, haveIds: [neck[1]] });
    expect(spot.warmup.drills.map(d => d.exerciseId)).toEqual([neck[2]]);
    expect(keys([row()], { haveIds: neck })).toEqual([]);
  });

  it("skips hidden spots", () => {
    expect(keys([row()], { hidden: key => key === "neck" })).toEqual([]);
  });
});

describe("soreAgo", () => {
  it("says how long ago, or still sore for an older ongoing log", () => {
    expect(soreAgo({ last: "2026-12-12", ongoing: false }, now)).toBe("sore today");
    expect(soreAgo({ last: "2026-12-11", ongoing: false }, now)).toBe("sore yesterday");
    expect(soreAgo({ last: "2026-12-09", ongoing: false }, now)).toBe("sore 3 days ago");
    expect(soreAgo({ last: "2026-10-01", ongoing: true }, now)).toBe("still sore");
  });
});
