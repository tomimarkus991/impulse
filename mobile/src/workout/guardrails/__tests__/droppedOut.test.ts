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

  it("shows a dropped pattern instead of its exercises and adds back the most-trained one", () => {
    const chinUps = [
      ...nov("chin", 4, 3),
      ...nov("chin", 11, 3),
      ...nov("chin", 18, 3),
      ...nov("chin", 22, 3),
    ];
    const ws = droppedOutWarnings(inp([...pullUps, ...chinUps, ...recent("dip")], DAY21));
    expect(ws).toHaveLength(1);
    expect(ws[0]).toMatchObject({
      key: "droppedOut:pattern:vertical_pull",
      subject: "Vertical pull",
      title: "Vertical pull dropped out",
      reason: "Last done 21 days ago, 8× in the 8 weeks before",
      level: 21,
      fix: { kind: "addBack", exerciseId: "chin" },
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
