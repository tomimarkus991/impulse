import { describe, expect, it } from "@jest/globals";
import { volumeWarnings } from "../volume";
import type { GuardrailInput } from "../types";
import type { Outcome } from "../../progress/chart";
import type { ProgressExercise } from "../../progress/types";
import { set } from "../../../test/guardrailSets";

const ex = (id: string, pattern: string): ProgressExercise => ({
  id,
  name: id,
  pattern,
  kind: "reps",
  perSide: false,
  loadStyle: "bodyweight",
});
const exercises = new Map([["pull", ex("pull", "vertical_pull")]]);
const NOW = new Date(2025, 11, 10, 18); // Wed; week starts Mon 8 Dec
const tenSets = (id: string, m: number, d: number) =>
  Array.from({ length: 10 }, () => set(id, "pull", 2025, m, d));
// 10 sets in each of the 4 weeks before (Mondays 10, 17, 24 Nov, 1 Dec)
const base = [
  ...tenSets("n10", 11, 10),
  ...tenSets("n17", 11, 17),
  ...tenSets("n24", 11, 24),
  ...tenSets("d1", 12, 1),
];
const thisWeek = (k: number) => Array.from({ length: k }, () => set("t", "pull", 2025, 12, 9));
const input = (extra: Partial<GuardrailInput> = {}): GuardrailInput => ({
  sets: [...base, ...thisWeek(14)],
  exercises,
  outcomes: [],
  pain: [],
  now: NOW,
  ...extra,
});
const ill = (start: Date, finish: Date | null = null): Outcome => ({
  startedAt: start.toISOString(),
  status: "sick",
  note: null,
  finishedAt: finish?.toISOString() ?? null,
});

describe("volumeWarnings", () => {
  it("fires over 30% above the average", () => {
    const [w] = volumeWarnings(input());
    expect(w).toMatchObject({
      rule: "volume",
      key: "volume:vertical_pull",
      severity: "amber",
      subject: "Vertical pull",
      level: 40,
      title: "Vertical pull up 40%",
      reason: "14 sets this week, average 10",
    });
    expect(w.fix).toEqual({
      kind: "cap",
      pattern: "vertical_pull",
      maxSets: 11 - 14,
      weekEnd: new Date(2025, 11, 15).toISOString(),
    });
  });
  it.each(["mobility", "cardio"])("never fires for %s", pattern => {
    const quiet = new Map([["pull", ex("pull", pattern)]]);
    expect(volumeWarnings(input({ exercises: quiet }))).toEqual([]);
  });
  it("doesn't fire at 30% or less", () => {
    expect(volumeWarnings(input({ sets: [...base, ...thisWeek(13)] }))).toEqual([]);
  });
  it("needs at least 6 sets this week", () => {
    const small = [10, 17, 24].map(d => set(`x${d}`, "pull", 2025, 11, d));
    expect(volumeWarnings(input({ sets: [...small, ...thisWeek(5)] }))).toEqual([]);
  });
  // An average of 4 a week, Mondays 10, 17, 24 Nov and 1 Dec
  const four = [
    ...[10, 17, 24].flatMap(d =>
      Array.from({ length: 4 }, () => set(`f${d}`, "pull", 2025, 11, d))
    ),
    ...Array.from({ length: 4 }, () => set("f1", "pull", 2025, 12, 1)),
  ];
  it("needs a jump of at least 4 sets", () => {
    // 7 against 4 is up 75%, but only 3 sets more
    expect(volumeWarnings(input({ sets: [...four, ...thisWeek(7)] }))).toEqual([]);
  });
  it("fires at a jump of exactly 4 sets", () => {
    expect(volumeWarnings(input({ sets: [...four, ...thisWeek(8)] }))).toMatchObject([
      { level: 100 },
    ]);
  });
  it("needs an average of at least 4 sets", () => {
    // 15 sets in the 4 weeks before is an average of 3.75: 6 this week would be up 60%
    const few = [10, 17, 24].flatMap(d =>
      Array.from({ length: 5 }, () => set(`a${d}`, "pull", 2025, 11, d))
    );
    expect(volumeWarnings(input({ sets: [...few, ...thisWeek(6)] }))).toEqual([]);
  });
  it("stays quiet for a new user without 4 full weeks before this week", () => {
    // Started Mon 24 Nov with 8 a week: its third week of 8 read as up 100% on 16 / 4 weeks
    const eight = (id: string, m: number, d: number) =>
      Array.from({ length: 8 }, () => set(id, "pull", 2025, m, d));
    const third = [...eight("n24", 11, 24), ...eight("d1", 12, 1), ...thisWeek(8)];
    expect(volumeWarnings(input({ sets: third }))).toEqual([]);
    // Started Mon 17 Nov: 3 weeks of 10 before this one are still too few to compare against
    const steady = [...tenSets("n17", 11, 17), ...tenSets("n24", 11, 24), ...tenSets("d1", 12, 1)];
    expect(volumeWarnings(input({ sets: [...steady, ...thisWeek(14)] }))).toEqual([]);
  });
  it("counts a first week that started mid-week as one of the 4", () => {
    const late = [...tenSets("n12", 11, 12), ...base.slice(10)];
    expect(volumeWarnings(input({ sets: [...late, ...thisWeek(14)] }))).toHaveLength(1);
  });
  it("doesn't count log results as history", () => {
    const logged = set("old", "pull", 2025, 10, 1, { source: "log" });
    const steady = [...tenSets("n17", 11, 17), ...tenSets("n24", 11, 24), ...tenSets("d1", 12, 1)];
    expect(volumeWarnings(input({ sets: [logged, ...steady, ...thisWeek(14)] }))).toEqual([]);
  });
  it("stays quiet after a sick or injured day in the 4 weeks before", () => {
    const outcomes = [ill(new Date(2025, 10, 20, 12))];
    expect(volumeWarnings(input({ outcomes }))).toEqual([]);
  });
  it("stays quiet when a long injury started earlier but lasted into the 4 weeks", () => {
    const outcomes = [ill(new Date(2025, 9, 1, 12), new Date(2025, 10, 12, 12))];
    expect(volumeWarnings(input({ outcomes }))).toEqual([]);
  });
  it("still fires when the sick day was more than 4 weeks before this week", () => {
    const outcomes = [ill(new Date(2025, 10, 5, 12))];
    expect(volumeWarnings(input({ outcomes }))).toHaveLength(1);
  });
});
