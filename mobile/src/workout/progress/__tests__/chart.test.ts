import { describe, expect, it } from "@jest/globals";
import { historySessions, illnessStarts, metricsFor, sessionPoints } from "../chart";
import type { BandInfo, ProgressExercise, ProgressSet } from "../types";
import type { SegmentDraft } from "../../types";

const bands = new Map<string, BandInfo>([["red", { id: "red", name: "Red", assistKg: 15, strength: "medium" }]]);
const seg = (p: Partial<SegmentDraft>): SegmentDraft => ({
  kind: "full", side: "both", reps: null, seconds: null, loadKg: null, bands: [], ...p,
});
const set = (workoutId: string, day: string, p: Partial<SegmentDraft>, source: ProgressSet["source"] = "app"): ProgressSet => ({
  setId: `${workoutId}-${Math.random()}`, workoutId, exerciseId: "pull",
  startedAt: `${day}T08:00:00.000Z`, source, segments: [seg(p)],
});
const pullUp: ProgressExercise = { id: "pull", name: "Pull-up", pattern: "vertical_pull", kind: "reps", perSide: false, loadStyle: "bodyweight" };

describe("metricsFor", () => {
  it("offers load when any set had kg, band when any had a band, and always volume", () => {
    const sets = [set("a", "2025-03-01", { reps: 5, loadKg: 10 }), set("b", "2025-03-02", { reps: 5, bands: [{ equipmentId: "red", wraps: 1 }] })];
    expect(metricsFor(pullUp, sets)).toEqual(["load", "reps", "band", "volume"]);
  });
  it("offers time for a time exercise", () => {
    expect(metricsFor({ ...pullUp, kind: "time" }, [])).toEqual(["time", "volume"]);
  });
  it("offers load for an external-load exercise without kg yet", () => {
    expect(metricsFor({ ...pullUp, loadStyle: "external" }, [])).toEqual(["load", "reps", "volume"]);
  });
});

describe("sessionPoints", () => {
  it("is one point per session with its best set", () => {
    const pts = sessionPoints(
      [set("a", "2025-03-01", { reps: 5, loadKg: 10 }), set("a", "2025-03-01", { reps: 3, loadKg: 12.5 }),
       set("b", "2025-03-04", { reps: 5, loadKg: 11 })],
      "load", bands, new Set(), new Set()
    );
    expect(pts.map(p => p.value)).toEqual([12.5, 11]);
  });
  it("uses the negative assistance for band, so lower is up", () => {
    const pts = sessionPoints([set("a", "2025-03-01", { reps: 5, bands: [{ equipmentId: "red", wraps: 1 }] })], "band", bands, new Set(), new Set());
    expect(pts[0].value).toBe(-15);
  });
  it("marks PR sessions and flags firsts and log results", () => {
    const pts = sessionPoints(
      [set("a", "2025-03-01", { reps: 5 }), set("b", "2025-03-04", { reps: 7 }, "log")],
      "reps", bands, new Set(["a-pr"]), new Set(["b"])
    );
    expect(pts.map(p => [p.flag])).toEqual([[false], [true]]);
  });
});

describe("illnessStarts", () => {
  it("is the first day of each run of the same status", () => {
    expect(
      illnessStarts([
        { startedAt: "2025-03-01T08:00:00.000Z", status: "sick" },
        { startedAt: "2025-03-02T08:00:00.000Z", status: "sick" },
        { startedAt: "2025-03-10T08:00:00.000Z", status: "sick" },
        { startedAt: "2025-03-11T08:00:00.000Z", status: "injured" },
      ])
    ).toEqual([
      { at: "2025-03-01T08:00:00.000Z", status: "sick" },
      { at: "2025-03-10T08:00:00.000Z", status: "sick" },
      { at: "2025-03-11T08:00:00.000Z", status: "injured" },
    ]);
  });
});

describe("historySessions", () => {
  it("groups sets by workout, newest first", () => {
    const h = historySessions([set("a", "2025-03-01", { reps: 5 }), set("a", "2025-03-01", { reps: 4 }), set("b", "2025-03-04", { reps: 6 }, "log")]);
    expect(h.map(s => [s.workoutId, s.sets.length, s.source])).toEqual([["b", 1, "log"], ["a", 2, "app"]]);
  });
});
