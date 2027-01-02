process.env.TZ = "Europe/Tallinn";

import { describe, expect, it } from "@jest/globals";
import type { Pattern, SelectEvent, SelectPreset } from "../../db/types";
import { draftWeek, routineFamilies, showsDrafts } from "../nextWeekDraft";

const local = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min);

let nextId = 1;
const event = (
  start: Date,
  presetId: number | null,
  over: Partial<SelectEvent> = {},
  hours = 1
): SelectEvent => ({
  id: nextId++,
  color: "#000000",
  locked: false,
  start: start.toISOString(),
  end: new Date(start.getTime() + hours * 3600_000).toISOString(),
  title: "x",
  presetId,
  trip: false,
  busy: false,
  ...over,
});
const preset = (id: number, title: string, archived = false) =>
  ({ id, title, archived, color: "#b91c1c" }) as SelectPreset;
const presets = [
  preset(1, "Push"),
  preset(2, "Pull"),
  preset(3, "Rest"),
  preset(4, "Old", true),
  preset(5, "Legs"),
  preset(6, "Back"),
];
const families = routineFamilies(
  new Map(
    Object.entries({
      1: { vertical_push: 6, horizontal_push: 6 },
      2: { vertical_pull: 6, horizontal_pull: 4 },
      5: { legs: 8 },
      6: { horizontal_pull: 6, core: 2 },
    }).map(([id, p]) => [Number(id), new Map(Object.entries(p)) as Map<Pattern, number>])
  )
);
/** Title and weekday of each draft, Monday first: "Pull Thu" */
const plan = (drafts: { preset: SelectPreset; start: Date }[]) =>
  drafts
    .slice()
    .sort((a, b) => a.start.getTime() - b.start.getTime())
    .map(d => `${d.preset.title} ${d.start.toLocaleDateString("en-GB", { weekday: "short" })}`);

// 2026-12-21 and 2026-12-28 are Mondays
const weekStart = local(2026, 12, 28);

describe("draftWeek", () => {
  it("copies last week's routine sessions to the same weekday and time", () => {
    const source = [event(local(2026, 12, 23, 18), 2), event(local(2026, 12, 21, 18), 1)];
    const drafts = draftWeek({ weekStart, source, target: [], presets });
    expect(drafts.map(d => [d.preset.title, d.start, d.end])).toEqual([
      ["Push", local(2026, 12, 28, 18), local(2026, 12, 28, 19)],
      ["Pull", local(2026, 12, 30, 18), local(2026, 12, 30, 19)],
    ]);
    expect(drafts[0].key).toBe("2026-12-28:1:18:00");
    expect(drafts[0].sourceStart).toEqual(local(2026, 12, 21, 18));
  });

  it("drafts nothing on a day that already has something, multi-day trips included", () => {
    const source = [
      event(local(2026, 12, 21, 18), 1),
      event(local(2026, 12, 23, 18), 2),
      event(local(2026, 12, 26, 11), 1),
    ];
    const target = [
      event(local(2026, 12, 28, 9), null, { title: "Dentist" }),
      // Thursday to Saturday
      event(local(2026, 12, 31, 8), null, { trip: true }, 24 * 2 + 1),
    ];
    const drafts = draftWeek({ weekStart, source, target, presets });
    expect(drafts.map(d => d.start)).toEqual([local(2026, 12, 30, 18)]);
  });

  it("passes over Rest, archived routines, events with no routine, days off and multi-day events", () => {
    const source = [
      event(local(2026, 12, 21, 18), 3),
      event(local(2026, 12, 22, 18), 4),
      event(local(2026, 12, 23, 18), null),
      event(local(2026, 12, 24, 18), 1, { busy: true }),
      event(local(2026, 12, 25, 8), 1, {}, 30),
    ];
    expect(draftWeek({ weekStart, source, target: [], presets })).toEqual([]);
  });

  it("leaves out dropped drafts and sessions more than 4 weeks back", () => {
    const source = [
      event(local(2026, 12, 21, 18), 1),
      event(local(2026, 12, 22, 18), 2),
      event(local(2026, 11, 23, 18), 1),
      event(local(2026, 12, 28, 18), 1),
    ];
    const drafts = draftWeek({
      weekStart,
      source,
      target: [],
      presets,
      dropped: new Set(["2026-12-28:1:18:00"]),
    });
    expect(drafts.map(d => d.key)).toEqual(["2026-12-29:2:18:00"]);
  });
});

describe("draftWeek spacing", () => {
  it("never puts two pull days back to back when another day is free", () => {
    // Last week: Push Mon, Pull Tue, Pull Wed. Wednesday's Pull moves to Thursday
    const source = [
      event(local(2026, 12, 21, 18), 1),
      event(local(2026, 12, 22, 18), 2),
      event(local(2026, 12, 23, 18), 6),
    ];
    const drafts = draftWeek({ weekStart, source, target: [], presets, families });
    expect(plan(drafts)).toEqual(["Push Mon", "Pull Tue", "Back Thu"]);
    const back = drafts.find(d => d.preset.id === 6)!;
    expect(back.start).toEqual(local(2026, 12, 31, 18));
    // Keyed by the day it was copied to, so a drop sticks wherever it was placed
    expect(back.key).toBe("2026-12-30:6:18:00");
    expect(back.sourceStart).toEqual(local(2026, 12, 23, 18));
  });

  it("alternates the families instead of stacking them", () => {
    // Last week: Pull Mon, Pull Tue, Push Wed, Legs Thu
    const source = [
      event(local(2026, 12, 21, 18), 2),
      event(local(2026, 12, 22, 18), 6),
      event(local(2026, 12, 23, 18), 1),
      event(local(2026, 12, 24, 18), 5),
    ];
    const drafts = draftWeek({ weekStart, source, target: [], presets, families });
    const days = drafts.map(d => ({
      day: d.start.getDay(),
      pull: d.preset.id === 2 || d.preset.id === 6,
    }));
    const pulls = days.filter(d => d.pull).map(d => d.day);
    expect(pulls).toHaveLength(2);
    expect(Math.abs(pulls[0] - pulls[1])).toBeGreaterThan(1);
    expect(drafts).toHaveLength(4);
  });

  it("keeps them back to back when no other day is free", () => {
    const source = [event(local(2026, 12, 21, 18), 2), event(local(2026, 12, 22, 18), 6)];
    // Wednesday to Sunday away
    const target = [event(local(2026, 12, 30, 8), null, { trip: true }, 24 * 4 + 1)];
    const drafts = draftWeek({ weekStart, source, target, presets, families });
    expect(plan(drafts)).toEqual(["Pull Mon", "Back Tue"]);
  });

  it("counts next week's planned sessions and the Sunday before", () => {
    // Pull on Sunday 27th, so Monday's copied Pull moves to Tuesday
    const source = [event(local(2026, 12, 21, 18), 2), event(local(2026, 12, 27, 10), 6)];
    const drafts = draftWeek({ weekStart, source, target: [], presets, families });
    expect(plan(drafts)).toEqual(["Pull Tue", "Back Sun"]);
    // Pull already planned on Wednesday: Thursday's copy moves off its neighbour
    const planned = [event(local(2026, 12, 30, 18), 2)];
    const thu = [event(local(2026, 12, 24, 18), 6)];
    expect(plan(draftWeek({ weekStart, source: thu, target: planned, presets, families }))).toEqual(
      ["Back Fri"]
    );
  });

  it("leaves routines without a family where they were", () => {
    const source = [event(local(2026, 12, 21, 18), 2), event(local(2026, 12, 22, 18), 2)];
    expect(plan(draftWeek({ weekStart, source, target: [], presets }))).toEqual([
      "Pull Mon",
      "Pull Tue",
    ]);
  });
});

describe("draftWeek structure", () => {
  it("follows a routine done on the same weekday in 2 of the last 4 weeks", () => {
    const source = [
      // Push on Mondays in 3 weeks, at 17:00 the latest time
      event(local(2026, 11, 30, 18), 1),
      event(local(2026, 12, 7, 18), 1),
      event(local(2026, 12, 21, 17), 1),
      // Pull on Thursdays twice, but on Tuesday last week
      event(local(2026, 12, 3, 19), 2),
      event(local(2026, 12, 17, 19), 2),
      event(local(2026, 12, 22, 19), 2),
      // Legs once, last Saturday: copied as last week's
      event(local(2026, 12, 26, 11), 5),
    ];
    const drafts = draftWeek({ weekStart, source, target: [], presets, families });
    expect(plan(drafts)).toEqual(["Push Mon", "Pull Thu", "Legs Sat"]);
    const push = drafts.find(d => d.preset.id === 1)!;
    expect(push.start).toEqual(local(2026, 12, 28, 17));
    expect(push.usual).toBe(true);
    expect(drafts.find(d => d.preset.id === 2)!.start).toEqual(local(2026, 12, 31, 19));
    expect(drafts.find(d => d.preset.id === 5)!.usual).toBeUndefined();
  });

  it("keeps the user's own structure even with the same family on neighbouring days", () => {
    const source = [
      event(local(2026, 12, 14, 18), 2),
      event(local(2026, 12, 15, 18), 6),
      event(local(2026, 12, 21, 18), 2),
      event(local(2026, 12, 22, 18), 6),
    ];
    const drafts = draftWeek({ weekStart, source, target: [], presets, families });
    expect(plan(drafts)).toEqual(["Pull Mon", "Back Tue"]);
    expect(drafts.every(d => d.usual)).toBe(true);
  });

  it("isn't a structure when a routine moves weekday every week", () => {
    const source = [
      event(local(2026, 12, 7, 18), 1),
      event(local(2026, 12, 15, 18), 1),
      event(local(2026, 12, 23, 18), 1),
    ];
    const drafts = draftWeek({ weekStart, source, target: [], presets, families });
    expect(plan(drafts)).toEqual(["Push Wed"]);
    expect(drafts[0].usual).toBeUndefined();
  });

  it("keeps last week's other session on a usual day with it", () => {
    const source = [
      event(local(2026, 12, 14, 18), 1),
      event(local(2026, 12, 21, 18), 1),
      event(local(2026, 12, 21, 8), 5),
    ];
    expect(plan(draftWeek({ weekStart, source, target: [], presets, families }))).toEqual([
      "Legs Mon",
      "Push Mon",
    ]);
  });

  it("drafts no usual session on a day that already has something", () => {
    const source = [event(local(2026, 12, 14, 18), 1), event(local(2026, 12, 21, 18), 1)];
    const target = [event(local(2026, 12, 28, 9), null, { title: "Dentist" })];
    expect(draftWeek({ weekStart, source, target, presets, families })).toEqual([]);
  });
});

describe("routineFamilies", () => {
  it("gives each routine the push, pull or legs family with the most sets, ties both", () => {
    const f = routineFamilies(
      new Map([
        [
          1,
          new Map<Pattern, number>([
            ["vertical_pull", 4],
            ["horizontal_push", 3],
          ]),
        ],
        [
          2,
          new Map<Pattern, number>([
            ["legs", 4],
            ["horizontal_push", 4],
          ]),
        ],
        [
          3,
          new Map<Pattern, number>([
            ["core", 6],
            ["mobility", 4],
          ]),
        ],
      ])
    );
    expect(f.get(1)).toEqual(new Set(["pull"]));
    expect(f.get(2)).toEqual(new Set(["legs", "push"]));
    expect(f.has(3)).toBe(false);
  });
});

describe("showsDrafts", () => {
  it("shows next week from Friday to Sunday only", () => {
    expect(showsDrafts(weekStart, local(2026, 12, 25, 9))).toBe(true);
    expect(showsDrafts(weekStart, local(2026, 12, 27, 23))).toBe(true);
    expect(showsDrafts(weekStart, local(2026, 12, 24, 9))).toBe(false);
    // This week's own page doesn't
    expect(showsDrafts(local(2026, 12, 21), local(2026, 12, 25, 9))).toBe(false);
  });
});
