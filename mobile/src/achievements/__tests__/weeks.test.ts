import { describe, expect, it } from "@jest/globals";
import { balancedWeeks, noGapWeeks, plannedDays } from "../weeks";
import type { SelectPreset } from "../../db/types";
import type { ProgressExercise, ProgressSet } from "../../workout/progress/types";

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).toISOString();
const preset = (id: number, title: string, archived = false) =>
  ({
    id,
    title,
    archived,
    color: "#fff",
    locked: false,
    pinned: false,
    position: 0,
  }) as SelectPreset;
const presets = [preset(1, "Rest"), preset(2, "Pull day"), preset(3, "Old", true)];

describe("plannedDays", () => {
  it("resolves by id, by title for old events, drops unknown presets, marks rest", () => {
    const days = plannedDays(
      [
        { start: at(2026, 1, 5), presetId: 2, title: "x", status: "finished" },
        { start: at(2026, 1, 6), presetId: null, title: "Pull day", status: null },
        { start: at(2026, 1, 7), presetId: null, title: "Old", status: null },
        { start: at(2026, 1, 8), presetId: 1, title: "Rest", status: "didnt_rest" },
      ],
      presets
    );
    expect(days.map(d => [d.rest, d.status])).toEqual([
      [false, "finished"],
      [false, null],
      [true, "didnt_rest"],
    ]);
  });
});

// Mondays: 2026-01-05, 01-12, 01-19, 01-26
const day = (y: number, m: number, d: number, status: string | null, rest = false) => ({
  start: at(y, m, d),
  rest,
  status,
});

describe("noGapWeeks", () => {
  const now = new Date(2026, 1, 2, 12); // Mon 2 Feb: every January week has ended
  it("judges each ended week with training days, oldest first", () => {
    const weeks = noGapWeeks(
      [
        day(2026, 1, 5, "finished"),
        day(2026, 1, 13, "cancelled"),
        day(2026, 1, 27, "finished"),
        day(2026, 2, 2, "finished"),
      ],
      [],
      now
    );
    expect(weeks.map(w => w.ok)).toEqual([true, false, true]); // week of 19 Jan has none; 2 Feb hasn't ended
  });
  it("lets sick or injured excuse a day, also inside a long injury", () => {
    const weeks = noGapWeeks(
      [day(2026, 1, 5, "sick"), day(2026, 1, 13, null), day(2026, 1, 14, "finished")],
      [{ startedAt: at(2026, 1, 12), status: "injured", note: null, finishedAt: at(2026, 1, 13) }],
      now
    );
    expect(weeks.map(w => w.ok)).toEqual([true, true]);
  });
  it("excuses a planned day without a workout on a trip day", () => {
    const planned = [
      day(2026, 1, 5, "finished"),
      day(2026, 1, 13, null),
      day(2026, 1, 14, "cancelled"),
    ];
    expect(noGapWeeks(planned, [], now).map(w => w.ok)).toEqual([true, false]);
    const away = new Set(["2026-01-13", "2026-01-14"]);
    expect(noGapWeeks(planned, [], now, new Set(), away).map(w => w.ok)).toEqual([true, true]);
  });
  it("ignores rest days whatever their outcome", () => {
    const weeks = noGapWeeks(
      [day(2026, 1, 5, "finished"), day(2026, 1, 6, "didnt_rest", true)],
      [],
      now
    );
    expect(weeks.map(w => w.ok)).toEqual([true]);
  });
  it("counts a planned day when another workout finished that day", () => {
    const trained = new Set(["2026-01-05"]);
    expect(noGapWeeks([day(2026, 1, 5, null)], [], now, trained).map(w => w.ok)).toEqual([true]);
  });
  it("breaks on a training day with no outcome", () => {
    expect(noGapWeeks([day(2026, 1, 5, null)], [], now).map(w => w.ok)).toEqual([false]);
  });
});

describe("balancedWeeks", () => {
  const ex = (id: string, pattern: string) =>
    [
      id,
      {
        id,
        name: id,
        pattern,
        kind: "reps",
        perSide: false,
        loadStyle: "bodyweight",
      } as ProgressExercise,
    ] as const;
  const exercises = new Map<string, ProgressExercise>([
    ex("pull", "vertical_pull"),
    ex("dip", "vertical_push"),
  ]);
  let n = 0;
  const set = (
    exerciseId: string,
    y: number,
    m: number,
    d: number,
    source: ProgressSet["source"] = "app"
  ): ProgressSet => ({
    setId: `s${++n}`,
    workoutId: `w${y}${m}${d}`,
    exerciseId,
    startedAt: at(y, m, d),
    source,
    segments: [],
  });
  it("is ok when the smaller side is at least 80% of the larger and both ≥ 1", () => {
    const sets = [
      ...Array.from({ length: 5 }, () => set("pull", 2026, 1, 6)),
      ...Array.from({ length: 4 }, () => set("dip", 2026, 1, 7)),
      ...Array.from({ length: 5 }, () => set("pull", 2026, 1, 13)),
      ...Array.from({ length: 3 }, () => set("dip", 2026, 1, 14)),
      set("pull", 2026, 1, 27),
      set("dip", 2026, 1, 27, "log"),
    ];
    const weeks = balancedWeeks(sets, exercises, new Date(2026, 1, 2, 12));
    // 5/4 ok, 5/3 not, 19 Jan empty, 26 Jan: the dip is a log result so push is 0
    expect(weeks.map(w => w.ok)).toEqual([true, false, false, false]);
  });
});
