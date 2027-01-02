import { describe, expect, it } from "@jest/globals";
import type { SelectPain } from "../../db/types";
import {
  DEFAULT_PAIN_SCORE,
  entriesFromRows,
  painInfo,
  painRows,
  reasonOf,
  skipLabel,
  severePain,
  skipsFromRows,
  STOP_PAIN,
  todaySpots,
  withScore,
  type PainEntry,
  type SkipPain,
} from "../pain";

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
        reason: null,
        workoutExerciseId: null,
        logId: null,
        digits: null,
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
        reason: null,
        workoutExerciseId: null,
        logId: null,
        digits: null,
      },
    ]);
  });

  it("leaves the links null for pain logged on a day", () => {
    const [row] = painRows([elbow], { date: "2026-12-03" }, () => "x");
    expect(row.setId).toBeNull();
    expect(row.workoutId).toBeNull();
  });
});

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
  reason: null,
  workoutExerciseId: null,
  logId: null,
  digits: null,
  ...over,
});

describe("entriesFromRows", () => {
  it("reads rows back, dropping unknown parts and clamping the score", () => {
    expect(
      entriesFromRows([
        row({}),
        row({ part: "tail" }),
        row({ kind: "muscle", part: "traps", side: null, score: 14 }),
      ])
    ).toEqual([elbow, { ...traps, score: 10 }]);
  });

  it("leaves out a skipped exercise's spots, so they never count as set or day pain", () => {
    expect(
      entriesFromRows([
        row({ reason: "pain" }),
        row({ id: "b", workoutId: "w1", workoutExerciseId: "we1", reason: "pain" }),
        row({ id: "c", reason: "protect", score: 0 }),
        row({ id: "d", reason: "off", score: 0 }),
      ])
    ).toEqual([elbow]);
  });
});

describe("skip spots", () => {
  const link = { date: "2026-12-04", workoutId: "w1", workoutExerciseId: "we1" };

  it("stores a skip's reason and card, with the real score for pain", () => {
    const [r] = painRows([elbow], { ...link, reason: "pain" }, () => "x");
    expect(r).toMatchObject({
      score: 6,
      reason: "pain",
      workoutId: "w1",
      workoutExerciseId: "we1",
      setId: null,
    });
  });

  it("stores score 0 for a spot that doesn't hurt", () => {
    const rows = painRows([elbow, traps], { ...link, reason: "protect" }, () => "x");
    expect(rows.map(r => [r.reason, r.score])).toEqual([
      ["protect", 0],
      ["protect", 0],
    ]);
    expect(painRows([traps], { ...link, reason: "off" }, () => "x")[0].score).toBe(0);
  });

  it("reads an old row with no reason as pain", () => {
    expect(reasonOf(row({}))).toBe("pain");
    expect(reasonOf(row({ reason: "protect" }))).toBe("protect");
    expect(reasonOf(row({ reason: "nonsense" }))).toBe("pain");
  });

  it("groups skip spots by card with their reason", () => {
    const skips = skipsFromRows([
      row({
        workoutExerciseId: "we1",
        reason: "protect",
        score: 0,
        kind: "muscle",
        part: "traps",
        side: null,
      }),
      row({ id: "b", workoutExerciseId: "we2", reason: "pain", score: 5 }),
      row({ id: "c", setId: "s1" }),
    ]);
    expect([...skips.keys()]).toEqual(["we1", "we2"]);
    expect(skips.get("we1")).toEqual({
      reason: "protect",
      spots: [{ kind: "muscle", part: "traps", side: null, score: 0 }],
    });
    expect(skips.get("we2")).toEqual({ reason: "pain", spots: [{ ...elbow, score: 5 }] });
  });

  it("groups a skipped set's spots by set, keyed by setId", () => {
    const skips = skipsFromRows(
      [
        row({ setId: "s1", reason: "off", score: 0 }),
        row({ id: "b", setId: "s2", reason: "pain", score: 4 }),
        row({ id: "c", workoutExerciseId: "we1" }),
      ],
      "setId"
    );
    expect([...skips.keys()]).toEqual(["s1", "s2"]);
    expect(skips.get("s1")).toEqual({ reason: "off", spots: [{ ...elbow, score: 0 }] });
    expect(skips.get("s2")).toEqual({ reason: "pain", spots: [{ ...elbow, score: 4 }] });
  });

  it("labels a skip with its reason and spots", () => {
    expect(skipLabel({ reason: "protect", spots: [{ ...traps, score: 0 }] })).toEqual({
      icon: "shield",
      text: "Protecting: Traps",
    });
    expect(skipLabel({ reason: "pain", spots: [{ ...elbow, score: 5 }] })).toEqual({
      icon: "pain",
      text: "Pain: Left elbow 5",
    });
    expect(
      skipLabel({
        reason: "off",
        spots: [{ kind: "joint", part: "lower_back", side: null, score: 0 }],
      })
    ).toEqual({ icon: "off", text: "Feels off: Lower back" });
    expect(skipLabel({ reason: "pain", spots: [elbow, traps] })?.text).toBe(
      "Pain: Left elbow 6, Traps 3"
    );
    expect(skipLabel(null)).toBeNull();
    expect(skipLabel({ reason: "pain", spots: [] })).toBeNull();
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

describe("painInfo", () => {
  it("names each band of scores", () => {
    expect([1, 2].map(n => painInfo(n).word)).toEqual(["Barely there", "Barely there"]);
    expect([3, 4].map(n => painInfo(n).word)).toEqual(["Mild pain", "Mild pain"]);
    expect([5, 6].map(n => painInfo(n).word)).toEqual(["Moderate pain", "Moderate pain"]);
    expect([7, 8].map(n => painInfo(n).word)).toEqual(["Strong pain", "Strong pain"]);
    expect([9, 10].map(n => painInfo(n).word)).toEqual(["Severe pain", "Severe pain"]);
  });

  it("explains each band in a sentence", () => {
    expect(painInfo(1).sentence).toBe("You only notice it if you think about it");
    expect(painInfo(3).sentence).toBe("Noticeable, but you train as normal");
    expect(painInfo(5).sentence).toBe("Changes how you move or what you pick");
    expect(painInfo(7).sentence).toBe("Hard to ignore, changes how you move");
    expect(painInfo(9).sentence).toBe("Stop training today");
  });

  it("goes from yellow at 1 to red at 10, a different colour per score", () => {
    expect(painInfo(1).color).toBe("#facc15");
    expect(painInfo(10).color).toBe("#dc2626");
    const colors = Array.from({ length: 10 }, (_, i) => painInfo(i + 1).color);
    expect(new Set(colors).size).toBe(10);
    colors.forEach(c => expect(c).toMatch(/^#[0-9a-f]{6}$/));
  });

  it("clamps and rounds out-of-range scores", () => {
    expect(painInfo(0)).toEqual(painInfo(1));
    expect(painInfo(14)).toEqual(painInfo(10));
    expect(painInfo(4.6)).toEqual(painInfo(5));
  });
});

it("links rows to a body log", () => {
  const rows = painRows(
    [{ kind: "joint", part: "lower_back", side: null, score: 4 }],
    { date: "2026-12-09", logId: "L" },
    () => "x"
  );
  expect(rows[0].logId).toBe("L");
  expect(
    painRows(
      [{ kind: "joint", part: "lower_back", side: null, score: 4 }],
      { date: "2026-12-09" },
      () => "x"
    )[0].logId
  ).toBeNull();
});

describe("severePain", () => {
  const set = (id: string, pain: PainEntry[], skipPain: SkipPain | null = null) => ({
    id,
    pain,
    skipPain,
  });
  const ex = (id: string, sets: ReturnType<typeof set>[], skipPain: SkipPain | null = null) => ({
    id,
    sets,
    skipPain,
  });
  const lats: PainEntry = { kind: "muscle", part: "lats", side: "right", score: 8 };

  it("stops at 7 and up", () => {
    expect(STOP_PAIN).toBe(7);
  });

  it("finds pain of 7 or more on a set, a skipped set and a skipped exercise, each with its own key", () => {
    const found = severePain([
      ex("we1", [set("s1", [elbow, lats]), set("s2", [], { reason: "pain", spots: [lats] })]),
      ex("we2", [], { reason: "pain", spots: [{ ...traps, score: 9 }] }),
    ]);
    expect(found.map(f => f.entry.score)).toEqual([8, 8, 9]);
    expect(new Set(found.map(f => f.key)).size).toBe(3);
  });

  it("leaves out pain under 7 and protect or feels-off spots", () => {
    expect(
      severePain([
        ex("we1", [set("s1", [elbow])], { reason: "protect", spots: [{ ...lats, score: 0 }] }),
        ex("we2", [set("s2", [], { reason: "off", spots: [lats] })]),
      ])
    ).toEqual([]);
  });
});

describe("todaySpots", () => {
  const back = (score: number) =>
    ({ kind: "muscle", part: "lower_back", side: "left", score }) as PainEntry;
  const knee = { kind: "joint", part: "knee", side: "right", score: 0 } as PainEntry;
  it("takes set pain and skipped spots, each once at its highest score", () => {
    expect(
      todaySpots([
        { sets: [{ pain: [back(5)] }, { pain: [{ ...back(0) }] }], skipPain: null },
        { sets: [], skipPain: { reason: "protect", spots: [back(0), knee] } },
        { sets: [{ pain: [back(3)] }] },
      ])
    ).toEqual([back(5), knee]);
  });
  it("is empty without any", () => {
    expect(todaySpots([{ sets: [{ pain: null }], skipPain: null }])).toEqual([]);
  });
});
