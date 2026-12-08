import { describe, expect, it } from "@jest/globals";
import { droppedOutWarnings } from "../droppedOut";
import { set } from "../../../test/guardrailSets";
import type { ProgressExercise } from "../../progress/types";
import type { GuardrailInput } from "../types";

const ex = (id: string, name: string, pattern: string, archived = false): ProgressExercise => ({
  id,
  name,
  pattern,
  kind: "reps",
  perSide: false,
  loadStyle: "bodyweight",
  archived,
});
const exercises = new Map([
  ["pull", ex("pull", "Pull-up", "vertical_pull")],
  ["chin", ex("chin", "Chin-up", "vertical_pull")],
  ["dip", ex("dip", "Dip", "vertical_push")],
]);
const inp = (sets: GuardrailInput["sets"], now: Date, ex = exercises): GuardrailInput => ({
  sets,
  exercises: ex,
  outcomes: [],
  pain: [],
  now,
});
/** One session (its own workout) of `k` sets on a day in November */
const nov = (exerciseId: string, d: number, k = 1) =>
  Array.from({ length: k }, () => set(`${exerciseId}-n${d}`, exerciseId, 2025, 11, d));
const recent = (exerciseId: string) => [set(`${exerciseId}-recent`, exerciseId, 2025, 12, 10)];

// Pull-up 4 sessions, the last on Mon 24 Nov at noon; 21 days later is 15 Dec
const pullUps = [...nov("pull", 3), ...nov("pull", 10), ...nov("pull", 17), ...nov("pull", 24)];
const DAY21 = new Date(2025, 11, 15, 18);
const DAY20 = new Date(2025, 11, 14, 18);

describe("droppedOutWarnings", () => {
  it("fires for an exercise gone 21 days after 4 sessions in the 8 weeks before", () => {
    // Chin-up keeps the pattern alive and is the training workout in the last 21 days
    expect(droppedOutWarnings(inp([...pullUps, ...recent("chin")], DAY21))).toEqual([
      {
        rule: "droppedOut",
        key: "droppedOut:ex:pull",
        severity: "blue",
        subject: "Pull-up",
        title: "Pull-up dropped out",
        reason: "Last done 21 days ago, 4× in the 8 weeks before",
        level: 21,
        fix: { kind: "addBack", exerciseId: "pull" },
      },
    ]);
  });

  it("is quiet at 20 days", () => {
    expect(droppedOutWarnings(inp([...pullUps, ...recent("chin")], DAY20))).toEqual([]);
  });

  it("needs 4 sessions in the 8 weeks before", () => {
    expect(droppedOutWarnings(inp([...pullUps.slice(1), ...recent("chin")], DAY21))).toEqual([]);
  });

  it("doesn't count log results as sessions", () => {
    const sets = [
      ...pullUps.slice(1),
      set("log", "pull", 2025, 11, 5, { source: "log" }),
      ...recent("chin"),
    ];
    expect(droppedOutWarnings(inp(sets, DAY21))).toEqual([]);
  });

  it("cuts by calendar day: day 21 fires in the morning, day 20 is quiet late at night", () => {
    const sets = [...pullUps, ...recent("chin")];
    expect(droppedOutWarnings(inp(sets, new Date(2025, 11, 15, 9)))).toMatchObject([
      { key: "droppedOut:ex:pull", level: 21 },
    ]);
    expect(droppedOutWarnings(inp(sets, new Date(2025, 11, 14, 23, 30)))).toEqual([]);
  });

  it("counts sessions back to day 76 and not day 77", () => {
    const three = pullUps.slice(1);
    const day = (d: number) => set(`pull-s${d}`, "pull", 2025, 9, d);
    // 15 Dec less 76 days is 30 Sep, less 77 days is 29 Sep
    expect(droppedOutWarnings(inp([day(29), ...three, ...recent("chin")], DAY21))).toEqual([]);
    expect(droppedOutWarnings(inp([day(30), ...three, ...recent("chin")], DAY21))).toHaveLength(1);
  });

  describe("a dropped pattern", () => {
    const run = (sets: GuardrailInput["sets"], ex = exercises) =>
      droppedOutWarnings(inp([...sets, ...recent("dip")], DAY21, ex));
    const chin = (days: number[], k = 1) => days.flatMap(d => nov("chin", d, k));

    it("shows instead of its exercises and adds back the one with the most sessions", () => {
      // Chin-up has more sets (15) but fewer sessions (3) than Pull-up (4)
      const ws = run([...pullUps, ...chin([4, 11, 18], 5)]);
      expect(ws).toHaveLength(1);
      expect(ws[0]).toMatchObject({
        key: "droppedOut:pattern:vertical_pull",
        subject: "Vertical pull",
        title: "Vertical pull dropped out",
        reason: "Last done 21 days ago, 7× in the 8 weeks before",
        level: 21,
        fix: { kind: "addBack", exerciseId: "pull" },
      });
    });

    it("breaks a tie in sessions by sets", () => {
      expect(run([...pullUps, ...chin([4, 11, 18, 22], 3)])[0].fix).toEqual({
        kind: "addBack",
        exerciseId: "chin",
      });
    });

    it("breaks a tie in sessions and sets by the most recent", () => {
      const pull = [3, 10, 17, 22].flatMap(d => nov("pull", d));
      expect(run([...pull, ...chin([2, 9, 16, 24])])[0].fix).toEqual({
        kind: "addBack",
        exerciseId: "chin",
      });
    });

    it("skips archived exercises when adding back", () => {
      const ex2 = new Map(exercises).set("pull", ex("pull", "Pull-up", "vertical_pull", true));
      expect(run([...pullUps, ...chin([4, 11, 18], 5)], ex2)[0].fix).toEqual({
        kind: "addBack",
        exerciseId: "chin",
      });
    });

    it("keeps the warning without a fix when all its exercises are archived", () => {
      const ex2 = new Map(exercises)
        .set("pull", ex("pull", "Pull-up", "vertical_pull", true))
        .set("chin", ex("chin", "Chin-up", "vertical_pull", true));
      expect(run([...pullUps, ...chin([4, 11, 18], 5)], ex2)).toMatchObject([
        { key: "droppedOut:pattern:vertical_pull", fix: null },
      ]);
    });
  });

  it("is quiet without a training workout in the last 21 days (a break, not a drop)", () => {
    expect(droppedOutWarnings(inp(pullUps, DAY21))).toEqual([]);
  });

  it("leaves archived exercises out", () => {
    const archived = new Map(exercises).set("pull", ex("pull", "Pull-up", "vertical_pull", true));
    expect(droppedOutWarnings(inp([...pullUps, ...recent("chin")], DAY21, archived))).toEqual([]);
  });
});
