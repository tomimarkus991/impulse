import { describe, expect, it } from "@jest/globals";
import type { SelectPain } from "../../db/types";
import { DEFAULT_PAIN_SCORE, entriesFromRows, painRows, withScore, type PainEntry } from "../pain";

const elbow: PainEntry = { kind: "joint", part: "elbow", side: "left", score: 6 };
const traps: PainEntry = { kind: "muscle", part: "traps", side: null, score: 3 };

describe("painRows", () => {
  it("makes one row per spot with the day and links", () => {
    let n = 0;
    const rows = painRows(
      [elbow, traps],
      { date: "2026-12-04", setId: "s1", workoutId: "w1" },
      () => `id${++n}`
    );
    expect(rows).toEqual([
      {
        id: "id1",
        date: "2026-12-04",
        kind: "joint",
        part: "elbow",
        side: "left",
        score: 6,
        setId: "s1",
        workoutId: "w1",
        note: null,
      },
      {
        id: "id2",
        date: "2026-12-04",
        kind: "muscle",
        part: "traps",
        side: null,
        score: 3,
        setId: "s1",
        workoutId: "w1",
        note: null,
      },
    ]);
  });

  it("leaves the links null for pain logged on a day", () => {
    const [row] = painRows([elbow], { date: "2026-12-03" }, () => "x");
    expect(row.setId).toBeNull();
    expect(row.workoutId).toBeNull();
  });
});

describe("entriesFromRows", () => {
  it("reads rows back, dropping unknown parts and clamping the score", () => {
    const row = (over: Partial<SelectPain>): SelectPain => ({
      id: "a",
      date: "2026-12-04",
      kind: "joint",
      part: "elbow",
      side: "left",
      score: 6,
      setId: null,
      workoutId: null,
      note: null,
      ...over,
    });
    expect(
      entriesFromRows([
        row({}),
        row({ part: "tail" }),
        row({ kind: "muscle", part: "traps", side: null, score: 14 }),
      ])
    ).toEqual([elbow, { ...traps, score: 10 }]);
  });
});

describe("withScore", () => {
  it("changes one spot's score", () => {
    expect(withScore([elbow, traps], traps, 8)).toEqual([elbow, { ...traps, score: 8 }]);
  });

  it("starts new spots at 3", () => {
    expect(DEFAULT_PAIN_SCORE).toBe(3);
  });
});
