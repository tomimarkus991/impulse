import { describe, expect, it } from "@jest/globals";
import { goalBar, goalText } from "../goalBar";
import type { SegmentDraft, SetDraft } from "../types";

const seg = (o: Partial<SegmentDraft>): SegmentDraft => ({
  kind: "full",
  side: "both",
  reps: null,
  seconds: null,
  loadKg: null,
  bands: [],
  ...o,
});
const set = (...segments: SegmentDraft[]): SetDraft => ({ warmup: false, segments });

describe("goalText", () => {
  it("names a hold or rep range", () => {
    expect(goalText("time", 10, 30)).toBe("Goal 10–30 s");
    expect(goalText("time", 60, 90)).toBe("Goal 1:00–1:30");
    expect(goalText("reps", 8, 12)).toBe("Goal 8–12 reps");
  });
  it("names an open goal by its floor", () => {
    expect(goalText("time", 13, 999)).toBe("Goal 13 s+");
    expect(goalText("time", 90, 999)).toBe("Goal 1:30+");
    expect(goalText("reps", 8, 999)).toBe("Goal 8+ reps");
  });
  it("is only for a real range of reps or seconds", () => {
    expect(goalText("reps", 8, 8)).toBeNull();
    expect(goalText("reps", 0, 999)).toBeNull();
    expect(goalText("time", null, 30)).toBeNull();
    expect(goalText("distance", 1000, 5000)).toBeNull();
  });
});

describe("goalBar", () => {
  it("puts the goal zone from min to the end, filling to the set's seconds", () => {
    expect(goalBar("time", 10, 30, set(seg({ seconds: 24 })))).toEqual({
      zoneStart: 10 / 30,
      fill: 0.8,
    });
  });
  it("shows only the zone for a row not logged yet", () => {
    expect(goalBar("reps", 8, 12, null)).toEqual({ zoneStart: 8 / 12, fill: null });
  });
  it("stops the fill at a full bar past the top", () => {
    expect(goalBar("reps", 8, 12, set(seg({ reps: 15 })))?.fill).toBe(1);
  });
  it("fills to the weaker side of a per-side set, ignoring drop-set segments", () => {
    const s = set(
      seg({ side: "left", reps: 12 }),
      seg({ side: "right", reps: 9 }),
      seg({ side: "left", reps: 4, loadKg: 5 })
    );
    expect(goalBar("reps", 8, 12, s)?.fill).toBe(9 / 12);
  });
  it("ends an open goal's bar at twice its floor, the zone from the floor on", () => {
    expect(goalBar("time", 13, 999, set(seg({ seconds: 10 })))).toEqual({
      zoneStart: 0.5,
      fill: 10 / 26,
    });
    expect(goalBar("time", 13, 999, set(seg({ seconds: 40 })))?.fill).toBe(1);
  });
  it("has no bar without a goal range", () => {
    expect(goalBar("reps", 8, 8, null)).toBeNull();
    expect(goalBar("reps", 0, 999, null)).toBeNull();
    expect(goalBar("distance", 1000, 5000, null)).toBeNull();
  });
});
