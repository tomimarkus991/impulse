import { describe, expect, it } from "@jest/globals";
import {
  plannedByPattern,
  skippedByPattern,
  upcomingRoutines,
  type PlannedSession,
} from "../plannedVolume";
import type { ProgressExercise } from "../types";

const ex = (id: string, pattern: string): [string, ProgressExercise] => [
  id,
  {
    id,
    name: id,
    pattern,
    kind: "reps",
    perSide: false,
    loadStyle: "bodyweight",
  } as ProgressExercise,
];
const exercises = new Map([ex("pullup", "vertical_pull"), ex("row", "horizontal_pull")]);
// Wednesday 23 Dec 2026, noon local
const now = new Date(2026, 11, 23, 12);
const at = (day: number, hour = 18) => new Date(2026, 11, day, hour).toISOString();

describe("plannedByPattern", () => {
  it("adds up this week's events from today on, by pattern", () => {
    const sessions: PlannedSession[] = [
      { kind: "event", start: at(23, 8), rows: [{ exerciseId: "pullup", sets: 4 }] },
      {
        kind: "event",
        start: at(26),
        rows: [
          { exerciseId: "pullup", sets: 5 },
          { exerciseId: "row", sets: 3 },
        ],
      },
    ];
    expect(plannedByPattern(sessions, exercises, now)).toEqual(
      new Map([
        ["vertical_pull", 9],
        ["horizontal_pull", 3],
      ])
    );
  });

  it("leaves out events missed earlier this week, and next week's", () => {
    const sessions: PlannedSession[] = [
      { kind: "event", start: at(22), rows: [{ exerciseId: "pullup", sets: 4 }] },
      { kind: "event", start: at(28), rows: [{ exerciseId: "pullup", sets: 4 }] },
    ];
    expect(plannedByPattern(sessions, exercises, now).size).toBe(0);
  });

  it("counts a workout in progress that started earlier this week", () => {
    const sessions: PlannedSession[] = [
      { kind: "active", start: at(22), rows: [{ exerciseId: "row", sets: 2 }] },
      { kind: "active", start: at(20), rows: [{ exerciseId: "row", sets: 2 }] },
    ];
    expect(plannedByPattern(sessions, exercises, now)).toEqual(new Map([["horizontal_pull", 2]]));
  });

  it("skips exercises it doesn't know and rows with no sets", () => {
    const sessions: PlannedSession[] = [
      {
        kind: "event",
        start: at(24),
        rows: [
          { exerciseId: "gone", sets: 3 },
          { exerciseId: "row", sets: 0 },
        ],
      },
    ];
    expect(plannedByPattern(sessions, exercises, now).size).toBe(0);
  });
});

describe("upcomingRoutines", () => {
  it("keeps this week's events from today on, each routine at its first start", () => {
    const sessions: PlannedSession[] = [
      { kind: "event", start: at(22), presetId: 1, rows: [] },
      { kind: "event", start: at(26), presetId: 2, rows: [] },
      { kind: "event", start: at(24), presetId: 2, rows: [] },
      { kind: "event", start: at(28), presetId: 3, rows: [] },
      { kind: "event", start: at(23), presetId: null, rows: [] },
      { kind: "active", start: at(23), presetId: 4, rows: [] },
    ];
    expect(upcomingRoutines(sessions, now)).toEqual(new Map([[2, at(24)]]));
  });
});

describe("skippedByPattern", () => {
  const legs = new Map([...exercises, ex("squat", "legs")]);
  it("counts this week's routine days that passed with no workout, or were marked off", () => {
    const sessions: PlannedSession[] = [
      // Monday, nothing saved: skipped
      {
        kind: "event",
        start: at(21),
        title: "Legs",
        presetId: 4,
        rows: [{ exerciseId: "squat", sets: 12 }],
      },
      // Saturday, marked sick ahead: skipped too
      {
        kind: "event",
        start: at(26),
        title: "Pull",
        skipped: true,
        rows: [{ exerciseId: "pullup", sets: 4 }],
      },
      // Today and later, still to come: not skipped
      { kind: "event", start: at(23, 8), title: "Pull", rows: [{ exerciseId: "pullup", sets: 4 }] },
      // Last week's: not this week
      { kind: "event", start: at(18), title: "Legs", rows: [{ exerciseId: "squat", sets: 12 }] },
    ];
    expect(skippedByPattern(sessions, legs, now)).toEqual(
      new Map([
        ["legs", { sets: 12, days: ["Legs on Mon"], routines: [4] }],
        ["vertical_pull", { sets: 4, days: ["Pull on Sat"], routines: [] }],
      ])
    );
  });
  it("leaves a marked-off day out of the sets still to come", () => {
    const sessions: PlannedSession[] = [
      { kind: "event", start: at(26), skipped: true, rows: [{ exerciseId: "pullup", sets: 4 }] },
    ];
    expect(plannedByPattern(sessions, exercises, now)).toEqual(new Map());
    expect(upcomingRoutines([{ ...sessions[0], presetId: 3 }], now)).toEqual(new Map());
  });
});
