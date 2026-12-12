import { describe, expect, it } from "@jest/globals";
import { comebacks, rampUpWarnings, wrongAfter } from "../rampUp";
import { set } from "../../../test/guardrailSets";
import type { Outcome } from "../../progress/chart";
import type { GuardrailInput, PainRow } from "../types";

const ill = (y: number, m: number, d: number, status: "sick" | "injured"): Outcome => ({
  startedAt: new Date(y, m - 1, d, 12).toISOString(),
  status,
  note: null,
  finishedAt: null,
});
const inp = (
  sets: GuardrailInput["sets"],
  now: Date,
  extra: Partial<GuardrailInput> = {}
): GuardrailInput => ({ sets, exercises: new Map(), outcomes: [], pain: [], now, ...extra });
const work = (id: string, d: number, m = 12, k = 10) =>
  Array.from({ length: k }, () => set(id, "pull", 2025, m, d));
const painRow = (date: string, score: number, extra: Partial<PainRow> = {}): PainRow => ({
  date,
  kind: "joint",
  part: "elbow",
  side: "left",
  score,
  reason: null,
  workoutId: "e",
  exerciseId: "pull",
  ...extra,
});

describe("rampUpWarnings", () => {
  it("fires after 7 days off", () => {
    const [w] = rampUpWarnings(inp(work("a", 1), new Date(2025, 11, 8, 18)));
    expect(w).toMatchObject({
      rule: "rampUp",
      key: "rampUp:a",
      severity: "amber",
      subject: "Comeback",
      level: 7,
      title: "Back after 7 days off",
      fix: { kind: "easeIn", step: 0 },
    });
  });
  it("is quiet at 6 days", () => {
    expect(rampUpWarnings(inp(work("a", 1), new Date(2025, 11, 7, 18)))).toEqual([]);
  });
  it("fires after a sick day even when the break is short", () => {
    const [w] = rampUpWarnings(
      inp(work("a", 1), new Date(2025, 11, 4, 18), { outcomes: [ill(2025, 12, 3, "sick")] })
    );
    expect(w.title).toBe("Back after being sick");
    expect(w.level).toBe(3);
  });
  it("fires during a long injury that started before the last workout", () => {
    const injury: Outcome = {
      ...ill(2025, 11, 1, "injured"),
      finishedAt: new Date(2025, 11, 5, 12).toISOString(),
    };
    const [w] = rampUpWarnings(
      inp(work("a", 20, 11), new Date(2025, 10, 23, 18), { outcomes: [injury] })
    );
    expect(w).toMatchObject({ key: "rampUp:a", title: "Back after being injured", level: 3 });
  });
  it("ignores a sick day before the last workout", () => {
    expect(
      rampUpWarnings(
        inp(work("a", 2), new Date(2025, 11, 4, 18), { outcomes: [ill(2025, 12, 1, "sick")] })
      )
    ).toEqual([]);
  });
  it("leaves log results out of the last training workout", () => {
    const sets = [...work("a", 1), set("log", "pull", 2025, 12, 6, { source: "log" })];
    expect(rampUpWarnings(inp(sets, new Date(2025, 11, 8, 18)))[0].key).toBe("rampUp:a");
  });
  it("says nothing without any training workout", () => {
    expect(rampUpWarnings(inp([], new Date(2025, 11, 8, 18)))).toEqual([]);
  });
});

describe("comebacks", () => {
  it("marks a full comeback that went wrong", () => {
    const sets = [
      ...work("a", 1, 11),
      ...work("b", 3, 11),
      ...work("c", 5, 11),
      ...work("d", 20, 11),
    ];
    const pain = [painRow("2025-11-29", 6)];
    expect(comebacks(inp(sets, new Date(2025, 11, 10), { pain }))).toEqual([
      expect.objectContaining({
        workoutId: "d",
        daysOff: 15,
        ill: false,
        full: true,
        wrong: { kind: "pain", date: "2025-11-29", spot: "joint:elbow:left" },
      }),
    ]);
  });
  it("calls a comeback at under 90% of before not full", () => {
    const sets = [...work("a", 1, 11), ...work("d", 20, 11, 8)];
    expect(comebacks(inp(sets, new Date(2025, 11, 10)))[0].full).toBe(false);
  });
  it("counts a sick day between two close workouts as a break", () => {
    const sets = [...work("a", 1, 11), ...work("b", 4, 11)];
    const [c] = comebacks(
      inp(sets, new Date(2025, 11, 10), { outcomes: [ill(2025, 11, 2, "sick")] })
    );
    expect(c).toMatchObject({ workoutId: "b", daysOff: 3, ill: true });
  });
  it("counts a long injury across two close workouts as a break", () => {
    const sets = [...work("a", 1, 11), ...work("b", 4, 11)];
    const injury: Outcome = {
      ...ill(2025, 10, 20, "injured"),
      finishedAt: new Date(2025, 10, 2, 12).toISOString(),
    };
    expect(comebacks(inp(sets, new Date(2025, 11, 10), { outcomes: [injury] }))).toMatchObject([
      { workoutId: "b", ill: true },
    ]);
  });
  it("finds a wrong on day 14 but not on the comeback's own day", () => {
    const sets = [...work("a", 1, 11), ...work("d", 20, 11)];
    const pain = [painRow("2025-11-20", 9), painRow("2025-12-04", 6)];
    expect(comebacks(inp(sets, new Date(2025, 11, 10), { pain }))[0].wrong).toEqual({
      kind: "pain",
      date: "2025-12-04",
      spot: "joint:elbow:left",
    });
  });
  it("finds no wrong after 14 days, nor in pain under 6 or protect rows", () => {
    const sets = [...work("a", 1, 11), ...work("d", 20, 11)];
    const pain = [
      painRow("2025-12-05", 7),
      painRow("2025-11-25", 5),
      painRow("2025-11-26", 8, { reason: "protect" }),
    ];
    expect(comebacks(inp(sets, new Date(2025, 11, 10), { pain }))[0].wrong).toBeNull();
  });
  it("takes the first of a sick day and a pain score as the wrong", () => {
    const sets = [...work("a", 1, 11), ...work("d", 20, 11)];
    expect(
      comebacks(
        inp(sets, new Date(2025, 11, 10), {
          outcomes: [ill(2025, 11, 23, "injured")],
          pain: [painRow("2025-11-29", 6)],
        })
      )[0].wrong
    ).toEqual({ kind: "injured", date: "2025-11-23" });
  });
});

describe("wrongAfter", () => {
  it("counts a gone log's pain", () => {
    const pain = [painRow("2025-12-09", 7, { workoutId: null, exerciseId: null, gone: true })];
    const from = new Date(2025, 11, 1, 18).toISOString();
    expect(wrongAfter(inp([], new Date(2025, 11, 10, 18), { pain }), from, 14)).toEqual({
      kind: "pain",
      date: "2025-12-09",
      spot: "joint:elbow:left",
    });
  });
});

describe("rampUpWarnings: a body log from lifting or sport", () => {
  const sets = work("a", 8); // 2 days ago
  const now = new Date(2025, 11, 10, 18);
  const log = (date: string, cause: string, extra: Partial<PainRow> = {}) =>
    painRow(date, 3, { workoutId: null, exerciseId: null, ongoing: true, cause, ...extra });

  it("counts a log still there after the last workout as an injury", () => {
    for (const cause of ["lifting", "sport"])
      expect(rampUpWarnings(inp(sets, now, { pain: [log("2025-12-09", cause)] }))).toMatchObject([
        { title: "Back after being injured", fix: { kind: "easeIn", step: 0 } },
      ]);
  });

  it("ignores other causes, gone logs and logs before the last workout", () => {
    for (const pain of [
      [log("2025-12-09", "slept")],
      [log("2025-12-09", "lifting", { ongoing: false, gone: true })],
      [log("2025-12-01", "lifting")],
      [log("2025-12-09", "lifting", { reason: "off" })],
    ])
      expect(rampUpWarnings(inp(sets, now, { pain }))).toEqual([]);
  });
});
