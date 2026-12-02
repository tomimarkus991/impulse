import { describe, expect, it } from "@jest/globals";
import {
  cardState,
  exerciseRows,
  isDone,
  nextRow,
  shortSet,
  summaryLine,
  supersetOrder,
  workoutProgress,
} from "../sessionFlow";
import type { SegmentDraft } from "../types";

const work = { warmup: false };
const warm = { warmup: true };
const ex = (id: string, plannedSets: number, sets: { warmup: boolean }[], status = "planned") => ({
  id,
  plannedSets,
  sets,
  status,
});
const seg = (over: Partial<SegmentDraft>): SegmentDraft => ({
  kind: "full",
  side: "both",
  reps: null,
  seconds: null,
  loadKg: null,
  bands: [],
  ...over,
});

describe("exerciseRows", () => {
  it("shows one row per ghost, confirmed rows first", () => {
    expect(exerciseRows([work], 3)).toEqual([
      { index: 0, label: "1", confirmed: true, ghostIndex: null },
      { index: 1, label: "2", confirmed: false, ghostIndex: 1 },
      { index: 2, label: "3", confirmed: false, ghostIndex: 2 },
    ]);
  });

  it("gives a warm-up its own row and keeps the planned work rows", () => {
    expect(exerciseRows([warm, work], 3).map(r => [r.label, r.confirmed, r.ghostIndex])).toEqual([
      ["W", true, null],
      ["1", true, null],
      ["2", false, 1],
      ["3", false, 2],
    ]);
  });

  it("adds rows for sets beyond the plan", () => {
    expect(exerciseRows([work, work, work], 2)).toHaveLength(3);
  });
});

describe("done detection", () => {
  it("is done when work sets reach the plan, ignoring warm-ups", () => {
    expect(isDone(ex("a", 2, [warm, work]))).toBe(false);
    expect(isDone(ex("a", 2, [warm, work, work]))).toBe(true);
  });

  it("never auto-completes an added exercise or a skipped one", () => {
    expect(isDone(ex("a", 0, [work], "added"))).toBe(false);
    expect(isDone(ex("a", 1, [work], "skipped"))).toBe(false);
  });

  it("finishes a superset card when every member is done", () => {
    expect(cardState([ex("a", 1, [work]), ex("b", 1, [])])).toBe("open");
    expect(cardState([ex("a", 1, [work]), ex("b", 1, [work])])).toBe("done");
  });

  it("ignores skipped members, and skips the card when all are skipped", () => {
    expect(cardState([ex("a", 1, [work]), ex("b", 1, [], "skipped")])).toBe("done");
    expect(cardState([ex("a", 1, [], "skipped")])).toBe("skipped");
  });
});

describe("superset order", () => {
  it("interleaves members round by round with tags", () => {
    const order = supersetOrder("A", [
      { id: "a", rows: 3 },
      { id: "b", rows: 2 },
    ]);
    expect(order.map(r => `${r.tag}:${r.row}`)).toEqual(["A1:0", "A2:0", "A1:1", "A2:1", "A1:2"]);
  });

  it("finds the next row to do, passing over skipped members", () => {
    const order = supersetOrder("A", [
      { id: "a", rows: 2 },
      { id: "b", rows: 2 },
    ]);
    expect(nextRow(order, [ex("a", 2, [work]), ex("b", 2, [])])).toEqual({
      memberId: "b",
      row: 0,
      tag: "A2",
    });
    expect(nextRow(order, [ex("a", 2, [work]), ex("b", 2, [], "skipped")])?.memberId).toBe("a");
    expect(nextRow(order, [ex("a", 2, [work, work]), ex("b", 2, [work, work])])).toBeNull();
  });
});

describe("workoutProgress", () => {
  it("counts work sets over planned, skipping skipped exercises", () => {
    expect(
      workoutProgress([ex("a", 3, [warm, work]), ex("b", 2, [], "skipped"), ex("c", 2, [work])])
    ).toEqual({ done: 2, planned: 5, ratio: 0.4 });
  });

  it("never passes full with extra or added sets", () => {
    expect(workoutProgress([ex("a", 1, [work, work]), ex("b", 0, [work], "added")]).ratio).toBe(1);
  });

  it("is empty with nothing planned", () => {
    expect(workoutProgress([]).ratio).toBe(0);
  });
});

describe("summary", () => {
  it("joins blocks with + and sides with /", () => {
    expect(shortSet([seg({ reps: 8 }), seg({ reps: 3, kind: "partial" })], "reps")).toBe("8+3");
    expect(
      shortSet([seg({ side: "left", reps: 5 }), seg({ side: "right", reps: 6 })], "reps")
    ).toBe("5/6");
    expect(shortSet([seg({ seconds: 30 })], "time")).toBe("30 s");
  });

  it("lists work sets, and marks skipped exercises", () => {
    const sets = [10, 9, 8].map(reps => ({ warmup: false, segments: [seg({ reps })] }));
    const warmup = { warmup: true, segments: [seg({ reps: 5 })] };
    expect(
      summaryLine([{ name: "Chin-up", kind: "reps", status: "planned", sets: [warmup, ...sets] }])
    ).toBe("Chin-up · 10, 9, 8");
    expect(summaryLine([{ name: "Dip", kind: "reps", status: "skipped", sets: [] }])).toBe(
      "Dip · skipped"
    );
  });
});
