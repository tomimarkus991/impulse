import { describe, expect, it } from "@jest/globals";
import { presetWeek } from "../presetWeek";
import { weekDays } from "../week";

// Wednesday 2 Dec 2026; the week runs Mon 30 Nov to Sun 6 Dec
const days = weekDays(new Date("2026-12-02T12:00:00"));
const at = (ymd: string, hour = 18) =>
  new Date(`${ymd}T${String(hour).padStart(2, "0")}:00:00`).toISOString();
const presets = [
  { id: 1, title: "Pull" },
  { id: 2, title: "Legs" },
  { id: 4, title: "Rest" },
];
// "Now" for every test unless one says otherwise: Wednesday evening
const now = new Date("2026-12-02T20:00:00");

const week_ = (
  ...args: [
    Date[],
    typeof presets,
    Parameters<typeof presetWeek>[2],
    Parameters<typeof presetWeek>[3],
  ]
) => presetWeek(...args, now);

describe("presetWeek", () => {
  it("marks a day done when a finished workout started on it", () => {
    const week = week_(
      days,
      presets,
      [],
      [{ eventId: null, presetId: 1, status: "finished", startedAt: at("2026-12-02") }]
    );
    expect(week.get(1)).toEqual([null, null, "done", null, null, null, null]);
    expect(week.get(2)).toEqual([null, null, null, null, null, null, null]);
  });

  it("marks a day planned when an event for the preset is on it", () => {
    const week = week_(
      days,
      presets,
      [{ id: 9, presetId: 2, title: "Legs", start: at("2026-12-04") }],
      []
    );
    expect(week.get(2)).toEqual([null, null, null, null, "planned", null, null]);
  });

  it("lets done win over planned on the same day", () => {
    const week = week_(
      days,
      presets,
      [{ id: 9, presetId: 1, title: "Pull", start: at("2026-12-02", 8) }],
      [{ eventId: 9, presetId: 1, status: "finished", startedAt: at("2026-12-02") }]
    );
    expect(week.get(1)?.[2]).toBe("done");
  });

  it("drops a planned day whose workout was cancelled", () => {
    const week = week_(
      days,
      presets,
      [{ id: 9, presetId: 1, title: "Pull", start: at("2026-12-01") }],
      [{ eventId: 9, presetId: 1, status: "cancelled", startedAt: at("2026-12-01") }]
    );
    expect(week.get(1)?.[1]).toBeNull();
  });

  it("moves a planned day to the day its workout was actually done", () => {
    const week = week_(
      days,
      presets,
      [{ id: 9, presetId: 1, title: "Pull", start: at("2026-12-01") }],
      [{ eventId: 9, presetId: 1, status: "finished", startedAt: at("2026-12-02") }]
    );
    expect(week.get(1)).toEqual([null, null, "done", null, null, null, null]);
  });

  it("keeps a planned day while its workout is still active", () => {
    const week = week_(
      days,
      presets,
      [{ id: 9, presetId: 1, title: "Pull", start: at("2026-12-03") }],
      [{ eventId: 9, presetId: 1, status: "active", startedAt: at("2026-12-03") }]
    );
    expect(week.get(1)?.[3]).toBe("planned");
  });

  it("matches older events without a preset id by title", () => {
    const week = week_(
      days,
      presets,
      [{ id: 9, presetId: null, title: "Legs", start: at("2026-11-30") }],
      []
    );
    expect(week.get(2)?.[0]).toBe("planned");
  });

  it("ignores events and workouts outside the week", () => {
    const week = week_(
      days,
      presets,
      [{ id: 9, presetId: 1, title: "Pull", start: at("2026-12-07") }],
      [{ eventId: null, presetId: 1, status: "finished", startedAt: at("2026-11-29") }]
    );
    expect(week.get(1)).toEqual([null, null, null, null, null, null, null]);
  });

  describe("Rest", () => {
    it("fills a rest day once the day has arrived", () => {
      const week = week_(
        days,
        presets,
        [
          { id: 9, presetId: 4, title: "Rest", start: at("2026-12-01") },
          { id: 10, presetId: 4, title: "Rest", start: at("2026-12-02", 23) },
        ],
        []
      );
      expect(week.get(4)?.slice(0, 3)).toEqual([null, "done", "done"]);
    });

    it("keeps a future rest day planned", () => {
      const week = week_(
        days,
        presets,
        [{ id: 9, presetId: 4, title: "Rest", start: at("2026-12-05") }],
        []
      );
      expect(week.get(4)?.[5]).toBe("planned");
    });
  });
});
