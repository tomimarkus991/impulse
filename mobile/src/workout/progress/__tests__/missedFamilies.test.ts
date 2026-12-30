process.env.TZ = "Europe/Tallinn";

import { describe, expect, it } from "@jest/globals";
import { missedFamilies } from "../missedFamilies";
import type { PlannedSession } from "../plannedVolume";
import type { ProgressExercise } from "../types";

const ex = (id: string, pattern: string): ProgressExercise => ({
  id,
  name: id,
  pattern,
  kind: "reps",
  perSide: false,
  loadStyle: "bodyweight",
});
const exercises = new Map(
  [
    ex("pullup", "vertical_pull"),
    ex("ringrow", "horizontal_pull"),
    ex("squat", "legs"),
    ex("dip", "vertical_push"),
    ex("wrist", "wrist_forearm"),
  ].map(e => [e.id, e])
);
const local = (y: number, m: number, d: number, h = 0) => new Date(y, m - 1, d, h);
const event = (start: Date, rows: [string, number][], skipped = false): PlannedSession => ({
  kind: "event",
  start: start.toISOString(),
  rows: rows.map(([exerciseId, sets]) => ({ exerciseId, sets })),
  presetId: 1,
  title: "Pull",
  ...(skipped ? { skipped: true } : {}),
});
const pull: [string, number][] = [
  ["pullup", 4],
  ["ringrow", 3],
];
// 2026-12-28 is a Monday; now is Wednesday noon
const now = local(2026, 12, 30, 12);

describe("missedFamilies", () => {
  it("gives the family of a day gone by with no workout", () => {
    expect(missedFamilies([event(local(2026, 12, 28, 18), pull)], exercises, now)).toEqual(
      new Set(["pull"])
    );
  });

  it("doesn't count today's sessions, last week's or a workout in progress", () => {
    const sessions: PlannedSession[] = [
      event(local(2026, 12, 30, 8), pull),
      event(local(2026, 12, 30, 18), pull),
      event(local(2026, 12, 27, 18), pull),
      { ...event(local(2026, 12, 29, 18), pull), kind: "active" },
    ];
    expect(missedFamilies(sessions, exercises, now)).toEqual(new Set());
  });

  it("counts one marked off up to today, not one marked off ahead", () => {
    expect(missedFamilies([event(local(2026, 12, 30, 18), pull, true)], exercises, now)).toEqual(
      new Set(["pull"])
    );
    expect(missedFamilies([event(local(2027, 1, 1, 18), pull, true)], exercises, now)).toEqual(
      new Set()
    );
  });

  it("gives the family most of the session's sets are in, each one on a tie", () => {
    const mon = local(2026, 12, 28, 18);
    const legsDay = event(mon, [
      ["squat", 6],
      ["pullup", 2],
    ]);
    const tie = event(mon, [
      ["squat", 3],
      ["dip", 3],
    ]);
    expect(missedFamilies([legsDay], exercises, now)).toEqual(new Set(["legs"]));
    expect(missedFamilies([tie], exercises, now)).toEqual(new Set(["legs", "push"]));
  });

  it("leaves out wrist work and exercises it doesn't know", () => {
    const mixed = event(local(2026, 12, 28, 18), [
      ["wrist", 6],
      ["gone", 4],
      ["pullup", 2],
    ]);
    expect(missedFamilies([mixed], exercises, now)).toEqual(new Set(["pull"]));
  });

  it("counts the family again from next Monday", () => {
    const missed = [event(local(2026, 12, 28, 18), pull)];
    expect(missedFamilies(missed, exercises, local(2027, 1, 4, 9))).toEqual(new Set());
  });
});
