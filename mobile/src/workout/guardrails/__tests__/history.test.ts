import { describe, expect, it } from "@jest/globals";
import { daysBetween, painSessions, spotKey, trainingWorkouts, weekTotals } from "../history";
import { set } from "../../../test/guardrailSets";
import type { PainRow } from "../types";

const pain = (date: string, score: number, extra: Partial<PainRow> = {}): PainRow => ({
  date,
  kind: "joint",
  part: "elbow",
  side: "left",
  score,
  reason: null,
  workoutId: null,
  exerciseId: null,
  ...extra,
});

describe("trainingWorkouts", () => {
  it("groups working sets per workout, oldest first, and leaves log results out", () => {
    const ws = trainingWorkouts([
      set("a", "pull", 2025, 12, 1, { readiness: 2 }),
      set("a", "pull", 2025, 12, 1),
      set("b", "pull", 2025, 12, 3, { rpe: 9 }),
      set("c", "pull", 2025, 12, 4, { source: "log" }),
    ]);
    expect(ws.map(w => [w.id, w.sets, w.readiness, w.rpe])).toEqual([
      ["a", 2, 2, null],
      ["b", 1, null, 9],
    ]);
  });
});

describe("daysBetween", () => {
  it("counts whole local days", () => {
    expect(daysBetween(new Date(2025, 11, 1, 23), new Date(2025, 11, 8, 1))).toBe(7);
  });
});

describe("weekTotals", () => {
  it("counts working sets per Monday week without log results, zero weeks included", () => {
    const t = weekTotals(
      [
        set("a", "pull", 2025, 12, 1),
        set("b", "pull", 2025, 12, 16),
        set("c", "pull", 2025, 12, 17, { source: "log" }),
      ],
      new Date(2025, 11, 1),
      new Date(2025, 11, 22)
    );
    expect(t.map(w => w.count)).toEqual([1, 0, 1]);
  });
});

describe("painSessions", () => {
  it("makes one session per workout or per day without one, with the highest score", () => {
    const s = painSessions([
      pain("2025-12-01", 3, { workoutId: "a" }),
      pain("2025-12-01", 5, { workoutId: "a" }),
      pain("2025-12-02", 4),
      pain("2025-12-03", 2, { reason: "protect" }),
    ]);
    expect(s.get("elbow")!.map(x => [x.date, x.score])).toEqual([
      ["2025-12-01", 5],
      ["2025-12-02", 4],
    ]);
  });
  it("keeps same-day sessions in the order they first appear in the input", () => {
    const s = painSessions([
      pain("2025-12-01", 3, { workoutId: "b" }),
      pain("2025-12-01", 4, { workoutId: "a" }),
      pain("2025-12-01", 5, { workoutId: "b" }),
    ]);
    expect(s.get("elbow")!.map(x => [x.workoutId, x.score])).toEqual([
      ["b", 5],
      ["a", 4],
    ]);
  });
  it("lists both a warm-up step's exercise and its card's", () => {
    const [x] = painSessions([
      pain("2025-12-01", 3, { workoutId: "a", exerciseId: "hspu", stepExerciseId: "pike" }),
      pain("2025-12-01", 4, { workoutId: "a", exerciseId: "hspu" }),
    ]).get("elbow")!;
    expect(x.exerciseIds).toEqual(["hspu", "pike"]);
  });
  it("carries the spot on each session", () => {
    const [x] = painSessions([
      pain("2025-12-01", 3, { kind: "muscle", part: "biceps", side: null }),
    ]).get("biceps")!;
    expect(x.spot).toEqual({ kind: "muscle", part: "biceps", side: null });
  });
  it("joins one region's sides and its muscle and joint names into one history", () => {
    const s = painSessions([
      pain("2025-12-01", 3, { side: "left" }),
      pain("2025-12-02", 4, { side: "right" }),
      pain("2025-12-03", 5, { kind: "muscle", part: "traps", side: "right" }),
      pain("2025-12-04", 2, { kind: "joint", part: "trapezius_neck", side: null }),
    ]);
    expect([...s].map(([k, v]) => [k, v.map(x => x.score)])).toEqual([
      ["elbow", [3, 4]],
      ["traps", [5, 2]],
    ]);
  });
  it("keys spots by kind, part and side", () => {
    expect(spotKey({ kind: "muscle", part: "biceps", side: null })).toBe("muscle:biceps:none");
  });
});
