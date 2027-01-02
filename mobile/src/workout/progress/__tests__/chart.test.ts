import { describe, expect, it } from "@jest/globals";
import {
  availableRanges, dateTicks, gridLines, historySessions, illnessNear, illnessStarts, inRange, metricLabel, metricsFor,
  movingAverage, nearestIndex, rangeChange, rangeStart, sessionPoints,
} from "../chart";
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
    expect(metricsFor(pullUp, sets)).toEqual(["load", "reps", "total", "band", "volume"]);
  });
  it("offers time for a time exercise", () => {
    expect(metricsFor({ ...pullUp, kind: "time" }, [])).toEqual(["time", "volume"]);
  });
  it("offers load for an external-load exercise without kg yet", () => {
    expect(metricsFor({ ...pullUp, loadStyle: "external" }, [])).toEqual(["load", "reps", "total", "volume"]);
  });
  it("puts strength first once a set has a bodyweight to score", () => {
    const sets = [{ ...set("a", "2025-03-01", { reps: 5 }), bodyweightKg: 80 }];
    expect(metricsFor(pullUp, sets)).toEqual(["strength", "reps", "total", "volume"]);
  });
});

describe("sessionPoints", () => {
  it("plots strength as the estimated 1RM: added kg for bodyweight, the total for weighted", () => {
    const bw = (workoutId: string, day: string, kg: number) => ({ ...set(workoutId, day, { reps: 5, loadKg: 20 }), bodyweightKg: kg });
    // +20 kg × 5: 4 kg more bodyweight moves the point by only 4 × 5 / 30 kg, not by 4 kg
    const pts = sessionPoints([bw("a", "2025-03-01", 78), bw("b", "2025-03-04", 82)], "strength", bands, new Set(), new Set());
    expect(pts.map(p => Math.round(p.value * 10) / 10)).toEqual([36.3, 37]);
    const weighted = sessionPoints([set("a", "2025-03-01", { reps: 5, loadKg: 60 })], "strength", bands, new Set(), new Set(), "external");
    expect(weighted[0].value).toBeCloseTo(70);
  });
  it("is one point per session with its best set", () => {
    const pts = sessionPoints(
      [set("a", "2025-03-01", { reps: 5, loadKg: 10 }), set("a", "2025-03-01", { reps: 3, loadKg: 12.5 }),
       set("b", "2025-03-04", { reps: 5, loadKg: 11 })],
      "load", bands, new Set(), new Set()
    );
    expect(pts.map(p => p.value)).toEqual([12.5, 11]);
  });
  it("adds a session's reps up for total reps", () => {
    const pts = sessionPoints(
      [set("a", "2025-03-01", { reps: 8 }), set("a", "2025-03-01", { reps: 6 }), set("b", "2025-03-04", { reps: 7 })],
      "total", bands, new Set(), new Set()
    );
    expect(pts.map(p => p.value)).toEqual([14, 7]);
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
  it("names the session's best set", () => {
    const a = set("a", "2025-03-01", { reps: 5, loadKg: 10 });
    const b = set("a", "2025-03-01", { reps: 3, loadKg: 12.5 });
    expect(sessionPoints([a, b], "load", bands, new Set(), new Set())[0].setId).toBe(b.setId);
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
      { at: "2025-03-01T08:00:00.000Z", status: "sick", note: null, days: 2, until: null },
      { at: "2025-03-10T08:00:00.000Z", status: "sick", note: null, days: 1, until: null },
      { at: "2025-03-11T08:00:00.000Z", status: "injured", note: null, days: 1, until: null },
    ]);
  });
  it("keeps the first day's note, e.g. which injury", () => {
    const [run] = illnessStarts([
      { startedAt: "2025-03-01T08:00:00.000Z", status: "injured", note: "Rotator cuff injury" },
      { startedAt: "2025-03-02T08:00:00.000Z", status: "injured", note: null },
    ]);
    expect([run.note, run.days]).toEqual(["Rotator cuff injury", 2]);
  });
  it("counts a long injury's days to its finishedAt and keeps it apart from days beside it", () => {
    const broken = {
      startedAt: "2025-09-12T06:00:00.000Z", finishedAt: "2025-10-17T20:59:59.000Z",
      status: "injured" as const, note: "Broken left index finger",
    };
    const runs = illnessStarts([{ startedAt: "2025-09-11T08:00:00.000Z", status: "injured" }, broken]);
    expect(runs.map(r => [r.days, r.until])).toEqual([[1, null], [36, "2025-10-17T20:59:59.000Z"]]);
  });
});

describe("historySessions", () => {
  it("groups sets by workout, newest first", () => {
    const h = historySessions([set("a", "2025-03-01", { reps: 5 }), set("a", "2025-03-01", { reps: 4 }), set("b", "2025-03-04", { reps: 6 }, "log")]);
    expect(h.map(s => [s.workoutId, s.sets.length, s.source])).toEqual([["b", 1, "log"], ["a", 2, "app"]]);
  });
  it("keeps each set's settings, for the rows' values", () => {
    const h = historySessions([{ ...set("a", "2025-03-01", { reps: 5 }), settings: { notch: 7 } }, set("a", "2025-03-01", { reps: 4 })]);
    expect(h[0].settings).toEqual([{ notch: 7 }, null]);
  });
});

describe("gridLines", () => {
  it("puts lines on round values, not on the data's own ends", () => {
    // 0.1 to 60 kg with 10 % padding: no "+30.1 kg"
    expect(gridLines(0.1 - 6, 60 + 6, false)).toEqual([50, 25, 0]);
  });
  it("uses whole steps for counts", () => {
    expect(gridLines(4.8, 7.2, true)).toEqual([7, 6, 5]);
  });
  it("allows 2.5 kg steps", () => {
    expect(gridLines(2, 9.5, false)).toEqual([7.5, 5, 2.5]);
  });
  it("uses a finer step to put a line over the highest value", () => {
    // 0 to 28 kg with 10 % padding: +30 kg over the PR, not a top line at +20
    expect(gridLines(-2.8, 30.8, false)).toEqual([20, 0]);
    expect(gridLines(-2.8, 30.8, false, 28)).toEqual([30, 20, 10, 0]);
  });
  it("adds a line above the highest value when no step inside the range reaches it", () => {
    // 10 to 28 kg with 10 % padding ends at 29.8: the chart grows to +30 kg rather than topping at +20
    expect(gridLines(8.2, 29.8, false, 28)).toEqual([30, 20, 10]);
  });
  it("keeps the round step when no finer one reaches the top", () => {
    expect(gridLines(0.1 - 6, 60 + 6, false, 60)).toEqual([60, 40, 20, 0]);
    expect(gridLines(0.1 - 6, 60 + 6, false, 50)).toEqual([50, 25, 0]);
  });
});

describe("ranges", () => {
  const now = new Date("2026-12-06T12:00:00.000Z");
  const at = (d: string) => ({ at: `${d}T08:00:00.000Z` });

  it("starts a range that many months back; All has no start", () => {
    // Local dates: across a clock change the UTC hour moves, the day doesn't
    expect(rangeStart("2M", new Date(2026, 11, 6, 12))).toEqual(new Date(2026, 9, 6, 12));
    expect(rangeStart("1Y", new Date(2026, 11, 6, 12))).toEqual(new Date(2025, 11, 6, 12));
    expect(rangeStart("All", now)).toBeNull();
  });
  it("keeps what's inside the range", () => {
    const pts = [at("2026-05-01"), at("2026-11-20"), at("2026-12-01")];
    expect(inRange(pts, "1M", now)).toEqual([at("2026-11-20"), at("2026-12-01")]);
    expect(inRange(pts, "All", now)).toEqual(pts);
  });
  it("offers the ranges with a session in them, and always All", () => {
    expect(availableRanges([at("2026-09-20")], now)).toEqual(["6M", "1Y", "All"]);
  });
});

describe("dateTicks", () => {
  const t = (d: string) => Date.parse(`${d}T12:00:00`);
  it("labels weeks for a month or two, the first with its year", () => {
    const ticks = dateTicks(t("2026-11-06"), t("2026-12-06"));
    expect(ticks.map(k => k.label)).toEqual(["9 Nov 2026", "16 Nov", "23 Nov", "30 Nov"]);
  });
  it("labels months from the span's start with its year, at most 6", () => {
    expect(dateTicks(t("2026-06-06"), t("2026-12-06")).map(k => k.label)).toEqual(["Jun 2026", "Aug", "Oct", "Dec"]);
    expect(dateTicks(t("2025-12-06"), t("2026-12-06")).map(k => k.label)).toEqual(["Dec 2025", "Mar", "May", "Jul", "Sep", "Nov"]);
  });
  it("gives each January its year", () => {
    expect(dateTicks(t("2025-10-20"), t("2026-04-06")).map(k => k.label)).toEqual(["Oct 2025", "Dec", "Jan 2026", "Feb", "Mar", "Apr"]);
    expect(dateTicks(t("2025-11-20"), t("2026-04-06")).map(k => k.label)).toContain("Jan 2026");
  });
  it("labels start, middle and end with the year for longer spans", () => {
    const ticks = dateTicks(t("2025-06-24"), t("2026-12-06"));
    expect(ticks.map(k => k.label)).toEqual(["Jun 2025", "Mar 2026", "Dec 2026"]);
  });
});

describe("nearestIndex", () => {
  it("is the target closest to the finger", () => {
    expect(nearestIndex([10, 50, 90], 62)).toBe(1);
    expect(nearestIndex([10, 50, 90], 200)).toBe(2);
    expect(nearestIndex([], 5)).toBe(-1);
  });
});

describe("movingAverage", () => {
  const p = (d: string, value: number) => ({ at: `${d}T08:00:00.000Z`, value });
  it("averages each point with the ones in the 4 weeks before it", () => {
    const pts = [p("2026-01-01", 4), p("2026-01-15", 6), p("2026-01-29", 2), p("2026-03-01", 10)];
    // 29 Jan: 1 Jan is exactly 28 days back, so it counts
    expect(movingAverage(pts)).toEqual([4, 5, 4, 10]);
  });
});

describe("rangeChange", () => {
  it("is the last value minus the first, none with under two points", () => {
    expect(rangeChange([{ value: 6 }, { value: 9 }, { value: 7.5 }])).toBe(1.5);
    expect(rangeChange([{ value: 6 }])).toBeNull();
  });
});

describe("illnessNear", () => {
  // Local times, as outcomes start at local midnight, so the test works in any time zone
  const local = (d: string) => new Date(`${d}T00:00:00`).toISOString();
  const run = (at: string, days: number, status: "sick" | "injured" = "injured") =>
    ({ at: local(at), status, note: null, days, until: null });
  const noon = (d: string) => new Date(`${d}T12:00:00`).toISOString();
  it("finds a run up to two days away, or one the session falls inside", () => {
    const runs = [run("2026-12-04", 1), run("2026-11-10", 3, "sick")];
    expect(illnessNear(noon("2026-12-03"), runs)).toEqual({ run: runs[0], days: 1 });
    expect(illnessNear(noon("2026-11-12"), runs)).toEqual({ run: runs[1], days: 0 });
    expect(illnessNear(noon("2026-11-25"), runs)).toBeNull();
  });
  it("finds a session in the middle of a long injury", () => {
    const runs = [run("2025-09-12", 36)];
    expect(illnessNear(noon("2025-10-01"), runs)).toEqual({ run: runs[0], days: 0 });
  });
});

describe("setting metric", () => {
  const notch = { id: "notch", name: "Notch", type: "number" as const, unit: "notch", step: 1, harder: "higher" as const };
  const feet = { id: "feet", name: "Feet", type: "list" as const, options: [{ id: "bench", name: "Bench" }, { id: "chair", name: "Chair" }, { id: "floor", name: "Floor" }] };
  const someSet = set("w1", "2025-03-01", { reps: 5 });

  it("opens first for an exercise with settings and labels it after the first setting", () => {
    const ex = { ...pullUp, settings: [notch] };
    const sets = [{ ...someSet, settings: { notch: 7 } }];
    expect(metricsFor(ex, sets)[0]).toBe("setting");
    expect(metricLabel("setting", ex)).toBe("Notch");
    expect(metricLabel("reps", ex)).toBe("Reps");
    expect(metricsFor(ex, [someSet])).not.toContain("setting");
  });

  it("leaves out the estimated 1RM, which a notch or a height doesn't turn into", () => {
    const scored = { ...someSet, bodyweightKg: 80 };
    expect(metricsFor({ ...pullUp, settings: [notch] }, [scored])).not.toContain("strength");
    expect(metricsFor({ ...pullUp, settings: [] }, [scored])).toContain("strength");
  });

  it("plots each workout's hardest value: a number as itself, a list as its position", () => {
    const sets = [
      { ...someSet, setId: "a", workoutId: "w1", settings: { notch: 7 } },
      { ...someSet, setId: "b", workoutId: "w1", settings: { notch: 8 } },
    ];
    expect(sessionPoints(sets, "setting", new Map(), new Set(), new Set(), "bodyweight", [notch])[0]).toMatchObject({ value: 8, setId: "b" });
    const listed = [{ ...someSet, settings: { feet: "chair" } }];
    expect(sessionPoints(listed, "setting", new Map(), new Set(), new Set(), "bodyweight", [feet])[0].value).toBe(1);
    // Lower is harder: the point is the rank (−7 beats −8), so higher is better on the chart too
    const lower = { ...notch, harder: "lower" as const };
    expect(sessionPoints(sets, "setting", new Map(), new Set(), new Set(), "bodyweight", [lower])[0]).toMatchObject({ value: -7, setId: "a" });
  });
});
