import { describe, expect, it } from "@jest/globals";
import {
  canWarmupAt,
  cardState,
  exerciseRows,
  isDone,
  nextRow,
  lastLoggedCard,
  nextSetAt,
  nextUp,
  nextUpText,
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

describe("activity done detection", () => {
  const climb = (plannedSets: number, sets: { warmup: boolean }[], status = "planned") => ({
    ...ex("a", plannedSets, sets, status),
    exercise: { kind: "duration" },
  });

  it("is done after its one set, whatever the routine planned", () => {
    expect(isDone(climb(3, []))).toBe(false);
    expect(isDone(climb(3, [work]))).toBe(true);
    expect(workoutProgress([climb(3, [])])).toEqual({ done: 0, planned: 1, ratio: 0 });
  });

  it("is done after its set even when added today", () => {
    expect(isDone(climb(0, [work], "added"))).toBe(true);
  });

  it("is a set row like any other as a timed warm-up row", () => {
    expect(isDone({ ...climb(2, [work]), timed: true })).toBe(false);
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

  it("puts a member's warm-ups right before its set 1, keeping the rounds lined up", () => {
    const order = supersetOrder("A", [
      { id: "a", rows: 3, warmups: 1 },
      { id: "b", rows: 2 },
    ]);
    expect(order.map(r => `${r.tag}:${r.row}:${r.round}`)).toEqual([
      "A1:0:0",
      "A1:1:0",
      "A2:0:0",
      "A1:2:1",
      "A2:1:1",
    ]);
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
      round: 0,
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

  it("leaves a set skipped this once out of both done and planned", () => {
    const skip = { warmup: false, skipped: true };
    expect(workoutProgress([ex("a", 3, [work, skip])])).toEqual({
      done: 1,
      planned: 2,
      ratio: 0.5,
    });
    // It still fills its row, so the exercise is done once the rest are
    expect(cardState([ex("a", 3, [work, skip, work])])).toBe("done");
  });

  it("calls a card skipped when every one of its sets was skipped", () => {
    const skip = { warmup: false, skipped: true };
    expect(cardState([ex("a", 2, [skip, skip])])).toBe("skipped");
    // In a superset the other member still makes it done
    expect(cardState([ex("a", 1, [skip]), ex("b", 1, [work])])).toBe("done");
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

  it("leaves skipped sets out, and marks a card whose sets were all skipped", () => {
    const done = { warmup: false, segments: [seg({ seconds: 30 })] };
    const skip = { warmup: false, skipped: true, segments: [] };
    expect(
      summaryLine([{ name: "Stretch", kind: "time", status: "planned", sets: [done, skip] }])
    ).toBe("Stretch · 30 s");
    expect(
      summaryLine([{ name: "Stretch", kind: "time", status: "planned", sets: [skip, skip, skip] }])
    ).toBe("Stretch · skipped");
  });

  it("says why an exercise was skipped", () => {
    expect(
      summaryLine([
        { name: "Dip", kind: "reps", status: "skipped", sets: [], skip: "Protecting: Traps" },
      ])
    ).toBe("Dip · skipped · Protecting: Traps");
  });
});

describe("nextUp", () => {
  const ex = (
    id: string,
    done: number,
    rows: number,
    extra: Partial<{ status: string; warm: number }> = {}
  ) => ({
    id,
    name: id,
    status: extra.status ?? "planned",
    rows,
    sets: [
      ...Array.from({ length: extra.warm ?? 0 }, () => ({ warmup: true })),
      ...Array.from({ length: done }, () => ({ warmup: false })),
    ],
  });

  it("names the next set of the same exercise", () => {
    expect(nextUp([[ex("Chin-up", 2, 3)], [ex("Dip", 0, 3)]], 0)).toEqual({
      name: "Chin-up",
      set: 3,
    });
  });

  it("moves on to the next card, wrapping round, and skips skipped exercises", () => {
    expect(
      nextUp(
        [[ex("Chin-up", 3, 3)], [ex("Dip", 0, 3, { status: "skipped" })], [ex("Row", 1, 3)]],
        0
      )
    ).toEqual({ name: "Row", set: 2 });
    expect(nextUp([[ex("Chin-up", 1, 3)], [ex("Dip", 3, 3)]], 1)).toEqual({
      name: "Chin-up",
      set: 2,
    });
  });

  it("goes back to the first superset member for the next round", () => {
    expect(nextUp([[ex("A1", 1, 3), ex("A2", 1, 3)]], 0)).toEqual({ name: "A1", set: 2 });
  });

  it("doesn't count warm-ups in the set number", () => {
    expect(nextUp([[ex("Chin-up", 1, 4, { warm: 1 })]], 0)).toEqual({ name: "Chin-up", set: 2 });
  });

  it("is null when everything is done", () => {
    expect(nextUp([[ex("Chin-up", 3, 3)]], 0)).toBeNull();
    expect(nextUpText(null)).toBe("Last set done");
    expect(nextUpText({ name: "Chin-up", set: 3 })).toBe("Next: Chin-up · set 3");
  });
});

describe("canWarmupAt", () => {
  const w = (id: string, warmup: boolean) => ({ id, warmup });

  it("allows a warm-up while only warm-ups came before", () => {
    expect(canWarmupAt([])).toBe(true);
    expect(canWarmupAt([w("a", true), w("b", true)])).toBe(true);
    expect(canWarmupAt([w("a", true), w("b", false)], "b")).toBe(true);
  });

  it("refuses one after a work set", () => {
    expect(canWarmupAt([w("a", false)])).toBe(false);
    expect(canWarmupAt([w("a", true), w("b", false), w("c", false)], "c")).toBe(false);
  });

  it("allows the first set to become a warm-up", () => {
    expect(canWarmupAt([w("a", false), w("b", false)], "a")).toBe(true);
  });
});

describe("nextSetAt and lastLoggedCard: the set to ✓ next, glowing on its card", () => {
  const ex = (id: string, done: number, rows: number, at: string[] = [], status = "planned") => ({
    id,
    name: id,
    status,
    rows,
    sets: Array.from({ length: done }, (_, i) => ({ warmup: false, completedAt: at[i] ?? "" })),
  });

  it("is the open row after the card last logged in, round by round in a superset", () => {
    const cards = [
      [ex("Chin-up", 1, 3, ["10:00"])],
      [ex("A1", 1, 2, ["10:05"]), ex("A2", 0, 2)],
      [ex("Dip", 0, 3)],
    ];
    expect(lastLoggedCard(cards)).toBe(1);
    expect(nextSetAt(cards, lastLoggedCard(cards))).toEqual({ memberId: "A2", row: 0 });
  });

  it("starts at the first card before any set, and wraps round to earlier cards", () => {
    expect(lastLoggedCard([[ex("Chin-up", 0, 3)], [ex("Dip", 0, 3)]])).toBe(0);
    expect(nextSetAt([[ex("Chin-up", 0, 3)], [ex("Dip", 0, 3)]], 0)).toEqual({
      memberId: "Chin-up",
      row: 0,
    });
    const cards = [[ex("Chin-up", 1, 3, ["10:00"])], [ex("Dip", 3, 3, ["", "", "10:09"])]];
    expect(nextSetAt(cards, lastLoggedCard(cards))).toEqual({ memberId: "Chin-up", row: 1 });
  });

  it("is null once every row is done or skipped", () => {
    expect(nextSetAt([[ex("Chin-up", 3, 3)], [ex("Dip", 0, 3, [], "skipped")]], 0)).toBeNull();
  });
});
