import { describe, expect, it } from "@jest/globals";
import type { SegmentDraft } from "../../types";
import {
  barsTitle,
  bestWithToday,
  historyHeader,
  historySetLines,
  labelStep,
  weekLabels,
} from "../sheetLabels";
import type { BandInfo, ProgressSet } from "../types";

const bands = new Map<string, BandInfo>();
const seg = (p: Partial<SegmentDraft>): SegmentDraft => ({
  kind: "full",
  side: "both",
  reps: null,
  seconds: null,
  loadKg: null,
  bands: [],
  ...p,
});
let n = 0;
const set = (day: string, reps: number, workoutId = `w-${day}`): ProgressSet => ({
  setId: `s${++n}`,
  workoutId,
  exerciseId: "pull",
  startedAt: `${day}T08:00:00.000Z`,
  source: "app",
  segments: [seg({ reps })],
});

describe("barsTitle", () => {
  it("names what each bar is per metric", () => {
    expect(barsTitle("reps")).toBe("Best set each week");
    expect(barsTitle("strength")).toBe("Best set each week");
    expect(barsTitle("total")).toBe("Total reps each week");
    expect(barsTitle("volume")).toBe("Sets each week");
  });
});

describe("historyHeader", () => {
  it("labels the value column by what the row's value is", () => {
    expect(historyHeader("reps").value).toBe("Best");
    expect(historyHeader("total").value).toBe("Total");
    expect(historyHeader("volume").value).toBe("Sets");
  });
});

describe("labelStep", () => {
  it("labels every bar when the label fits its slot", () => {
    expect(labelStep(30, 28)).toBe(1);
  });
  it("skips bars when labels would collide", () => {
    expect(labelStep(14, 28)).toBe(2);
    expect(labelStep(10, 28)).toBe(3);
  });
});

describe("weekLabels", () => {
  const now = new Date(2026, 11, 25, 12); // Friday 25 Dec 2026
  const week = (y: number, m: number, d: number, value = 1) => ({
    weekStart: new Date(y, m, d).toISOString(),
    value,
  });
  const bars = [week(2026, 11, 7), week(2026, 11, 14), week(2026, 11, 21)];

  it("writes each bar's Monday and 'now' for this week", () => {
    expect(weekLabels(bars, now)).toEqual(["7 Dec", "14 Dec", "now"]);
  });
  it("counts the skipped labels back from the newest", () => {
    expect(weekLabels(bars, now, 2)).toEqual(["7 Dec", null, "now"]);
  });
  it("dates the newest bar when it isn't this week", () => {
    expect(weekLabels(bars.slice(0, 2), now)).toEqual(["7 Dec", "14 Dec"]);
  });
});

describe("bestWithToday", () => {
  const history = [set("2026-12-01", 6), set("2026-12-04", 7)];

  it("counts today's logged sets that beat the stored best", () => {
    const today = [set("2026-12-25", 8, "today"), set("2026-12-25", 6, "today")];
    const r = bestWithToday(history, today, bands, []);
    expect(r.best?.reps).toEqual({ reps: 8, at: "2026-12-25T08:00:00.000Z" });
    expect(r.newKinds).toEqual(["reps"]);
    expect(r.was?.best.reps?.reps).toBe(7);
    expect(r.was?.at).toBe("2026-12-04T08:00:00.000Z");
  });

  it("keeps the old best when today doesn't beat it", () => {
    const r = bestWithToday(history, [set("2026-12-25", 7, "today")], bands, []);
    expect(r.best?.reps?.reps).toBe(7);
    expect(r.newKinds).toEqual([]);
    expect(r.was).toBeUndefined();
  });

  it("puts today last even when its start sorts before an older session", () => {
    const r = bestWithToday(history, [set("2026-11-01", 9, "today")], bands, []);
    expect(r.newKinds).toEqual(["reps"]);
    expect(r.best?.reps?.at).toBe("2026-11-01T08:00:00.000Z");
  });

  it("marks a first session", () => {
    const r = bestWithToday([], [set("2026-12-25", 5, "today")], bands, []);
    expect(r.first).toBe(true);
    expect(r.best?.reps?.reps).toBe(5);
  });

  it("gives nothing with no sets logged today", () => {
    expect(bestWithToday(history, [], bands, [])).toEqual({
      best: undefined,
      newKinds: [],
      first: false,
    });
  });
});

describe("historySetLines", () => {
  const names = new Map<string, string>();
  const reps = (r: number, loadKg: number | null = null) => [seg({ reps: r, loadKg })];

  it("gives each set its own load when the loads differ", () => {
    expect(historySetLines([reps(8, 5), reps(6, 7.5)], "reps", "bodyweight", names)).toEqual([
      "8 · +5 kg",
      "6 · +7.5 kg",
    ]);
  });

  it("puts a shared load once, on the first line", () => {
    expect(
      historySetLines([reps(12, 11), reps(10, 11), reps(9, 11)], "reps", "bodyweight", names)
    ).toEqual(["12 · +11 kg", "10", "9"]);
  });

  it("keeps a multi-segment set whole on its line", () => {
    const negative = [seg({ reps: 5 }), seg({ kind: "negative", reps: 1, seconds: 4 })];
    expect(historySetLines([negative, reps(8)], "reps", "bodyweight", names)).toEqual([
      "5 + 1 × 4 s negative",
      "8",
    ]);
  });

  it("is empty for no sets", () => {
    expect(historySetLines([], "reps", "bodyweight", names)).toEqual([]);
  });
});
