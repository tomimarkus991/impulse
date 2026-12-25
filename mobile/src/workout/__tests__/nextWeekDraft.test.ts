process.env.TZ = "Europe/Tallinn";

import { describe, expect, it } from "@jest/globals";
import type { SelectEvent, SelectPreset } from "../../db/types";
import { draftWeek, showsDrafts } from "../nextWeekDraft";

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
const presets = [preset(1, "Push"), preset(2, "Pull"), preset(3, "Rest"), preset(4, "Old", true)];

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

  it("leaves out dropped drafts and sessions outside the week before", () => {
    const source = [
      event(local(2026, 12, 21, 18), 1),
      event(local(2026, 12, 22, 18), 2),
      event(local(2026, 12, 14, 18), 1),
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

describe("showsDrafts", () => {
  it("shows next week from Friday to Sunday only", () => {
    expect(showsDrafts(weekStart, local(2026, 12, 25, 9))).toBe(true);
    expect(showsDrafts(weekStart, local(2026, 12, 27, 23))).toBe(true);
    expect(showsDrafts(weekStart, local(2026, 12, 24, 9))).toBe(false);
    // This week's own page doesn't
    expect(showsDrafts(local(2026, 12, 21), local(2026, 12, 25, 9))).toBe(false);
  });
});
