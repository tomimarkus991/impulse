import { describe, expect, it } from "@jest/globals";
import { emptyWarnings } from "../empty";
import { set } from "../../../test/guardrailSets";
import type { ProgressSet } from "../../progress/types";
import type { GuardrailInput } from "../types";

type Rating = Partial<Pick<ProgressSet, "readiness" | "rpe" | "source">>;
/** One workout per rating, a day apart from 1 Dec, two sets each */
const inp = (ratings: Rating[]): GuardrailInput => ({
  sets: ratings.flatMap((r, i) => [
    set(`w${i}`, "pull", 2025, 12, i + 1, r),
    set(`w${i}`, "pull", 2025, 12, i + 1, r),
  ]),
  exercises: new Map(),
  outcomes: [],
  pain: [],
  now: new Date(2025, 11, 20, 18),
});
const r = (readiness: number): Rating => ({ readiness });
const rpe = (v: number): Rating => ({ rpe: v });
const none: Rating = {};

describe("emptyWarnings", () => {
  it("fires on three low-readiness workouts in a row", () => {
    expect(emptyWarnings(inp([r(4), r(2), r(1), r(2)]))).toEqual([
      {
        rule: "empty",
        key: "empty:w3",
        severity: "amber",
        subject: "Readiness",
        title: "Running on empty",
        reason: "Readiness 2, 1, 2 over your last 3 workouts",
        level: 3,
        fix: { kind: "lighter" },
      },
    ]);
  });

  it("is quiet when the last workout has nothing recorded", () => {
    expect(emptyWarnings(inp([r(2), r(2), none]))).toEqual([]);
  });

  it("breaks the run on a workout with nothing recorded", () => {
    expect(emptyWarnings(inp([r(2), r(2), none, r(1), r(2)]))).toEqual([]);
  });

  it("breaks the run on readiness 3 and RPE 8", () => {
    expect(emptyWarnings(inp([r(2), { readiness: 3, rpe: 8 }, r(1), r(2)]))).toEqual([]);
  });

  it("names RPE when all three were very hard", () => {
    expect(emptyWarnings(inp([rpe(9), rpe(9), rpe(10)]))[0].reason).toBe(
      "RPE 9, 9, 10 over your last 3 workouts"
    );
  });

  it("fires on a mix of low readiness and very hard RPE", () => {
    expect(emptyWarnings(inp([r(2), rpe(9), r(1)]))[0].reason).toBe(
      "Low readiness or very hard RPE in your last 3 workouts"
    );
  });

  it("counts the whole run as the level", () => {
    expect(emptyWarnings(inp([r(5), r(2), rpe(9), r(1), r(2)]))[0].level).toBe(4);
  });

  it("leaves log results out", () => {
    expect(emptyWarnings(inp([r(2), r(2), { source: "log", readiness: 1 }]))).toEqual([]);
  });
});
