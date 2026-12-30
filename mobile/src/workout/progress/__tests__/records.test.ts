import { describe, expect, it } from "@jest/globals";
import { headlineBest } from "../format";
import { records, sharedRecords } from "../records";
import type { BandInfo, ProgressSet } from "../types";
import type { SegmentDraft } from "../../types";

const bands = new Map<string, BandInfo>([
  ["red", { id: "red", name: "Red", assistKg: 15, strength: "medium" }],
  ["green", { id: "green", name: "Green", assistKg: 25, strength: "heavy" }],
]);
const seg = (p: Partial<SegmentDraft>): SegmentDraft => ({
  kind: "full", side: "both", reps: null, seconds: null, loadKg: null, bands: [], ...p,
});
const band = (...ids: string[]) => ids.map(equipmentId => ({ equipmentId, wraps: 1 as const }));
let n = 0;
const set = (day: string, segs: Partial<SegmentDraft>[], p: Partial<ProgressSet> = {}): ProgressSet => ({
  setId: `s${++n}`,
  workoutId: `w-${day}`,
  exerciseId: "pull",
  startedAt: `${day}T08:00:00.000Z`,
  source: "app",
  segments: segs.map(seg),
  ...p,
});
const START = "2025-01-01T08:00:00.000Z";

describe("records", () => {
  it("makes the first set a FIRST, not a PR", () => {
    const { events } = records([set("2025-03-01", [{ reps: 3, loadKg: 10 }])], bands, START);
    expect(events.map(e => e.type)).toEqual(["first"]);
  });
  it("finds a heaviest-load PR", () => {
    const { events, best } = records(
      [set("2025-03-01", [{ reps: 5, loadKg: 10 }]), set("2025-03-04", [{ reps: 3, loadKg: 12.5 }])],
      bands, START
    );
    expect(events[0]).toMatchObject({ type: "pr", kind: "load", startedAt: "2025-03-04T08:00:00.000Z" });
    expect(best.get("pull")?.load).toMatchObject({ kg: 12.5, reps: 3 });
  });
  it("needs a strictly better value", () => {
    const { events } = records(
      [set("2025-03-01", [{ reps: 5, loadKg: 10 }]), set("2025-03-04", [{ reps: 6, loadKg: 10 }])],
      bands, START
    );
    expect(events.filter(e => e.type === "pr")).toHaveLength(0);
  });
  it("counts the first set of a kind as nothing to beat", () => {
    // Weighted sets first, then the first bodyweight reps: no reps PR yet
    const { events } = records(
      [set("2025-03-01", [{ reps: 5, loadKg: 10 }]), set("2025-03-04", [{ reps: 12 }]),
       set("2025-03-08", [{ reps: 14 }])],
      bands, START
    );
    expect(events.filter(e => e.type === "pr").map(e => e.kind)).toEqual(["reps"]);
  });
  it("finds a lighter band with summed assistance", () => {
    const { events } = records(
      [set("2025-03-01", [{ reps: 5, bands: band("red", "green") }]),
       set("2025-03-04", [{ reps: 5, bands: band("green") }])],
      bands, START
    );
    expect(events[0]).toMatchObject({ type: "pr", kind: "band" });
  });
  it("ends the band PR with a NO BAND first", () => {
    const { events, best } = records(
      [set("2025-03-01", [{ reps: 5, bands: band("green") }]), set("2025-03-04", [{ reps: 2 }]),
       set("2025-03-08", [{ reps: 5, bands: band("red") }])],
      bands, START
    );
    expect(events.map(e => e.type)).toEqual(["no_band", "first"]);
    expect(best.get("pull")?.band).toEqual({ none: true, since: "2025-03-04T08:00:00.000Z" });
  });
  it("gives no NO BAND first when an earlier set already had no band", () => {
    const { events } = records(
      [set("2025-03-01", [{ reps: 2 }]), set("2025-03-04", [{ reps: 5, bands: band("green") }]),
       set("2025-03-08", [{ reps: 3 }])],
      bands, START
    );
    expect(events.map(e => e.type)).toEqual(["pr", "first"]);
  });
  it("makes the band best No band once sets without a band come back after banded ones", () => {
    // No band at first, then bands, then no band again: the best is No band, with no NO BAND event
    const { events, best } = records(
      [set("2025-03-01", [{ seconds: 5 }]), set("2025-03-04", [{ seconds: 8, bands: band("green") }]),
       set("2025-03-08", [{ seconds: 8, bands: band("red") }]), set("2025-03-12", [{ seconds: 4 }]),
       set("2025-03-15", [{ seconds: 9, bands: band("red") }])],
      bands, START
    );
    expect(best.get("pull")?.band).toEqual({ none: true, since: "2025-03-12T08:00:00.000Z" });
    expect(events.map(e => e.type)).not.toContain("no_band");
    expect(events.filter(e => e.kinds?.includes("band")).map(e => e.startedAt.slice(0, 10))).toEqual(["2025-03-08"]);
  });
  it("finds a longest hold", () => {
    const { events } = records(
      [set("2025-03-01", [{ seconds: 12 }]), set("2025-03-04", [{ seconds: 18 }])], bands, START
    );
    expect(events[0]).toMatchObject({ type: "pr", kind: "hold" });
  });
  it("shows one event with the headline kind when a set beats several", () => {
    const { events } = records(
      [set("2025-03-01", [{ reps: 5, loadKg: 10 }, { reps: 8 }]),
       set("2025-03-04", [{ reps: 3, loadKg: 12.5 }, { reps: 10 }])],
      bands, START
    );
    const prs = events.filter(e => e.type === "pr");
    expect(prs).toHaveLength(1);
    expect(prs[0]).toMatchObject({ kind: "load", kinds: ["load", "reps"] });
  });
  it("hides firsts within 14 days of the first workout, keeps later ones", () => {
    const { events } = records(
      [set("2025-01-10", [{ reps: 3 }]), set("2025-02-01", [{ reps: 4 }], { exerciseId: "dip" })],
      bands, START
    );
    expect(events.map(e => e.exerciseId)).toEqual(["dip"]);
  });
  it("counts log results", () => {
    const { events } = records(
      [set("2025-03-01", [{ reps: 5 }]), set("2025-03-04", [{ reps: 7 }], { source: "log" })],
      bands, START
    );
    expect(events[0]).toMatchObject({ type: "pr", source: "log" });
  });
  it("counts one PR per workout, its best set, against earlier workouts", () => {
    const { events, best } = records(
      [set("2025-03-01", [{ reps: 4 }]),
       set("2025-03-04", [{ reps: 5 }]), set("2025-03-04", [{ reps: 6 }]), set("2025-03-04", [{ reps: 7 }])],
      bands, START
    );
    const prs = events.filter(e => e.type === "pr");
    expect(prs).toHaveLength(1);
    expect(prs[0]).toMatchObject({ kind: "reps", kinds: ["reps"] });
    expect(prs[0].values.reps).toBe(7);
    expect(best.get("pull")?.reps?.reps).toBe(7);
  });
  it("gives an exercise's first workout one FIRST and no PR", () => {
    const sets = [set("2025-03-04", [{ reps: 5 }]), set("2025-03-04", [{ reps: 6 }]), set("2025-03-04", [{ reps: 7 }])];
    const { events } = records(sets, bands, START);
    expect(events.map(e => e.type)).toEqual(["first"]);
    expect(events[0].setId).toBe(sets[0].setId);
  });
  it("lists events newest first", () => {
    const { events } = records(
      [set("2025-03-01", [{ reps: 5 }]), set("2025-03-04", [{ reps: 7 }]), set("2025-03-08", [{ reps: 9 }])],
      bands, START
    );
    expect(events.map(e => e.startedAt.slice(0, 10))).toEqual(["2025-03-08", "2025-03-04", "2025-03-01"]);
  });

  it("keeps the previous best and its date on a PR", () => {
    const { events } = records(
      [set("2025-03-01", [{ reps: 3, loadKg: 10 }]), set("2025-03-08", [{ reps: 3, loadKg: 15 }])],
      bands,
      START
    );
    const pr = events[0];
    expect(pr.type).toBe("pr");
    expect(pr.prev?.best.load?.kg).toBe(10);
    expect(pr.prev?.at).toBe("2025-03-01T08:00:00.000Z");
  });

  it("has no prev on a first", () => {
    const { events } = records([set("2025-03-01", [{ reps: 3, loadKg: 10 }])], bands, START);
    expect(events[0].prev).toBeUndefined();
  });

  it("keeps the previous band on a NO BAND first", () => {
    const { events } = records(
      [set("2025-03-01", [{ reps: 5, bands: band("green") }]), set("2025-03-08", [{ reps: 5 }])],
      bands,
      START
    );
    expect(events[0].type).toBe("no_band");
    const prevBand = events[0].prev?.best.band;
    expect(prevBand && !("none" in prevBand) ? prevBand.bandIds : null).toEqual(["green"]);
  });

  it("passes the workout's finish time through", () => {
    const { events } = records(
      [
        set("2025-03-01", [{ reps: 3, loadKg: 10 }]),
        set("2025-03-08", [{ reps: 3, loadKg: 15 }], { finishedAt: "2025-03-08T09:10:00.000Z" }),
      ],
      bands,
      START
    );
    expect(events[0].finishedAt).toBe("2025-03-08T09:10:00.000Z");
  });
});

describe("sharedRecords", () => {
  const equipment: BandInfo[] = [];
  it("reuses the result for the same loaded arrays and recomputes for new ones", () => {
    const sets = [set("2025-12-01", [{ reps: 5, loadKg: 10 }])];
    const a = sharedRecords(sets, equipment, null);
    expect(sharedRecords(sets, equipment, null)).toBe(a);
    expect(a).toEqual(records(sets, new Map(), null));
    const more = [...sets, set("2025-12-03", [{ reps: 5, loadKg: 12 }])];
    expect(sharedRecords(more, equipment, null)).not.toBe(a);
    expect(sharedRecords(more, equipment, "2025-12-01")).toEqual(records(more, new Map(), "2025-12-01"));
    // The exercises are part of the cache key: a new array recomputes
    const exercises = [{ id: "pull", settings: null }];
    expect(sharedRecords(more, equipment, null, exercises)).not.toBe(sharedRecords(more, equipment, null));
  });
});

describe("records with settings", () => {
  const notch = { id: "notch", name: "Notch", type: "number" as const, unit: "notch", step: 1, harder: "higher" as const };
  const settingsOf = new Map([["pull", [notch]]]);
  const at = (day: string, n: number | null, reps: number) =>
    set(day, [{ reps }], n == null ? {} : { settings: { notch: n } });

  it("gives a setting PR for a harder notch or more reps at the same notch, never reps PRs", () => {
    const sets = [
      at("2025-12-01", 7, 5),
      at("2025-12-03", 7, 8),
      at("2025-12-05", 6, 12),
      at("2025-12-07", 8, 3),
    ];
    const { events, best } = records(sets, bands, null, settingsOf);
    expect(events.filter(e => e.type === "pr").map(e => [e.startedAt.slice(0, 10), e.kind])).toEqual([
      ["2025-12-07", "setting"],
      ["2025-12-03", "setting"],
    ]);
    const b = best.get("pull")!;
    expect(b.setting).toEqual({ values: { notch: 8 }, reps: 3, seconds: null, at: "2025-12-07T08:00:00.000Z" });
    expect(b.reps).toBeUndefined();
    expect(b.hold).toBeUndefined();
  });

  it("gives no PR for the first set with values after sets without, and no best before it", () => {
    const before = records([at("2025-12-01", null, 5)], bands, null, settingsOf);
    expect(before.best.get("pull")!.setting).toBeUndefined();
    const { events, best } = records([at("2025-12-01", null, 5), at("2025-12-03", 2, 5)], bands, null, settingsOf);
    expect(events.filter(e => e.type === "pr")).toEqual([]);
    expect(best.get("pull")!.setting?.values).toEqual({ notch: 2 });
  });

  it("makes the first time from its hardest set, so it reads like the best", () => {
    const sets = [at("2025-12-01", 7, 8), { ...at("2025-12-01", 8, 8), workoutId: "w-2025-12-01" }];
    const first = records(sets, bands, null, settingsOf).events.find(e => e.type === "first")!;
    expect(first.settings).toEqual({ notch: 8 });
  });

  it("counts holds from sets without values, so the exercise still has a best", () => {
    const feet = { ...notch, id: "feet", name: "Feet" };
    const hold = (day: string, seconds: number) => set(day, [{ seconds }]);
    const { best } = records(
      [hold("2025-12-01", 20), hold("2025-12-03", 35), hold("2025-12-05", 30)],
      bands, null, new Map([["pull", [notch, feet]]])
    );
    const b = best.get("pull")!;
    expect(b.hold).toEqual({ seconds: 35, at: "2025-12-03T08:00:00.000Z" });
    expect(b.setting).toBeUndefined();
    expect(headlineBest(b)).toBe("hold");
  });

  it("takes reps and holds only from sets without values when they're mixed", () => {
    const sets = [
      at("2025-12-01", null, 5),
      at("2025-12-03", 3, 12),
      at("2025-12-05", null, 6),
      set("2025-12-07", [{ seconds: 20 }]),
      set("2025-12-09", [{ seconds: 50 }], { settings: { notch: 4 } }),
    ];
    const { events, best } = records(sets, bands, null, settingsOf);
    const b = best.get("pull")!;
    expect(b.reps).toEqual({ reps: 6, at: "2025-12-05T08:00:00.000Z" });
    expect(b.hold).toEqual({ seconds: 20, at: "2025-12-07T08:00:00.000Z" });
    expect(b.setting?.values).toEqual({ notch: 4 });
    expect(events.filter(e => e.type === "pr").map(e => [e.startedAt.slice(0, 10), e.kind])).toEqual([
      ["2025-12-09", "setting"],
      ["2025-12-05", "reps"],
    ]);
  });

  it("gives no reps or hold best when every set has values", () => {
    const sets = [
      set("2025-12-01", [{ seconds: 20 }], { settings: { notch: 2 } }),
      set("2025-12-03", [{ seconds: 40 }], { settings: { notch: 2 } }),
      at("2025-12-05", 3, 8),
    ];
    const b = records(sets, bands, null, settingsOf).best.get("pull")!;
    expect(b.hold).toBeUndefined();
    expect(b.reps).toBeUndefined();
    expect(headlineBest(b)).toBe("setting");
  });

  it("still gives load PRs", () => {
    const sets = [
      set("2025-12-01", [{ reps: 5, loadKg: 5 }], { settings: { notch: 7 } }),
      set("2025-12-03", [{ reps: 5, loadKg: 10 }], { settings: { notch: 7 } }),
    ];
    const pr = records(sets, bands, null, settingsOf).events.find(e => e.type === "pr")!;
    expect(pr.kinds).toEqual(["load"]);
  });
});
