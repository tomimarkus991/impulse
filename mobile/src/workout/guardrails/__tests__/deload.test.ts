import { describe, expect, it } from "@jest/globals";
import { addWeeks } from "date-fns";
import { deloads, deloadWarnings, markedWeeks } from "../deload";
import { set } from "../../../test/guardrailSets";
import type { GuardrailInput } from "../types";

const NOW = new Date(2025, 11, 10, 18); // Wed; this week starts Mon 8 Dec
const FIRST = new Date(2025, 9, 6); // Mon 6 Oct, 9 full weeks before this week
/** `counts[i]` working sets on the Tuesday of week i after 6 Oct */
const weeks = (counts: number[]) =>
  counts.flatMap((k, i) => {
    const tue = addWeeks(new Date(2025, 9, 7), i);
    return Array.from({ length: k }, () =>
      set(`w${i}`, "pull", tue.getFullYear(), tue.getMonth() + 1, tue.getDate())
    );
  });
const inp = (counts: number[], extra: Partial<GuardrailInput> = {}): GuardrailInput => ({
  sets: weeks(counts),
  exercises: new Map(),
  outcomes: [],
  pain: [],
  now: NOW,
  ...extra,
});

describe("deloadWarnings", () => {
  it("fires after 9 full weeks with no lighter week", () => {
    expect(deloadWarnings(inp([20, 20, 20, 20, 20, 20, 20, 20, 20]))).toEqual([
      {
        rule: "deload",
        key: "deload",
        severity: "amber",
        subject: "Lighter week",
        title: "Time for a lighter week",
        reason: "9 weeks in a row with no lighter week",
        level: 9,
        fix: { kind: "deload", until: new Date(2025, 11, 17, 18).toISOString() },
      },
    ]);
  });

  it("is quiet when a lighter week was 4 weeks ago (3 weeks since)", () => {
    expect(deloadWarnings(inp([20, 20, 20, 20, 20, 13, 20, 20, 20]))).toEqual([]);
  });

  it("doesn't count 70% of the average as lighter", () => {
    expect(deloadWarnings(inp([20, 20, 20, 20, 20, 14, 20, 20, 20]))[0].level).toBe(9);
  });

  it("is quiet when a zero week was 2 weeks ago", () => {
    expect(deloadWarnings(inp([20, 20, 20, 20, 20, 20, 20, 0, 20]))).toEqual([]);
  });

  it("is quiet with fewer than 5 full weeks", () => {
    expect(deloadWarnings(inp([20, 20, 20, 20]))).toEqual([]);
  });

  it("leaves log results and this week's sets out", () => {
    const sets = [
      ...weeks([20, 20, 20, 20, 20, 13, 20, 20, 20]),
      set("log", "pull", 2025, 11, 11, { source: "log" }), // would lift 13 to 14
      ...Array.from({ length: 30 }, () => set("now", "pull", 2025, 12, 9)),
    ];
    expect(deloadWarnings(inp([], { sets }))).toEqual([]);
  });
});

describe("deloads", () => {
  it("returns the lighter weeks' Mondays", () => {
    expect(deloads(inp([20, 20, 20, 20, 20, 13, 20, 20, 20]))).toEqual([new Date(2025, 10, 10)]);
  });
});

describe("markedWeeks", () => {
  it("lists every full week from the first set, the first 4 never lighter", () => {
    const ws = markedWeeks(inp([5, 0, 0, 0, 20, 20, 20, 20, 20]));
    expect(ws[0].weekStart).toEqual(FIRST);
    expect(ws.map(w => [w.count, w.lighter])).toEqual([
      [5, false],
      [0, false],
      [0, false],
      [0, false],
      [20, false],
      [20, false],
      [20, false],
      [20, false],
      [20, false],
    ]);
  });
});
