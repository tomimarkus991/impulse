process.env.TZ = "Europe/Tallinn";

import { describe, expect, it } from "@jest/globals";
import type { SelectEvent, SelectPreset } from "../../db/types";
import {
  lightOfferContent,
  lightOfferTap,
  NOT_TODAY,
  planLightOffers,
  START_LIGHTER,
  planTravelOffers,
  travelOfferContent,
  usualStartTime,
} from "../lightOffer";

// Local-time constructor (months are 1-based here for readability)
const local = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min);

// 2026-12-07 is a Monday
const mondays = (times: [number, number][]) =>
  times.map(([h, min], i) => local(2026, 12, 7 - 7 * i, h, min));

describe("usualStartTime", () => {
  it("is the median start on that weekday with at least 3 of them", () => {
    const starts = [
      ...mondays([
        [18, 0],
        [17, 30],
        [19, 0],
      ]),
      local(2026, 12, 8, 7, 0),
    ];
    expect(usualStartTime(starts, 1)).toEqual({ hour: 18, minute: 0 });
  });

  it("averages the two middle starts of an even count", () => {
    const starts = mondays([
      [18, 0],
      [17, 0],
      [19, 0],
      [20, 0],
    ]);
    expect(usualStartTime(starts, 1)).toEqual({ hour: 18, minute: 30 });
  });

  it("falls back to every workout's median with fewer than 3 on the weekday", () => {
    const starts = [
      ...mondays([
        [18, 0],
        [18, 0],
      ]),
      local(2026, 12, 8, 7, 0),
      local(2026, 12, 9, 7, 0),
      local(2026, 12, 10, 9, 0),
    ];
    expect(usualStartTime(starts, 1)).toEqual({ hour: 9, minute: 0 });
  });

  it("is unknown with fewer than 5 workouts", () => {
    expect(
      usualStartTime(
        mondays([
          [18, 0],
          [18, 0],
        ]),
        1
      )
    ).toBeNull();
    expect(usualStartTime([], 3)).toBeNull();
  });
});

let nextId = 1;
const event = (start: Date, title: string, presetId: number | null = 1): SelectEvent => ({
  id: nextId++,
  color: "#000000",
  locked: false,
  start: start.toISOString(),
  end: new Date(start.getTime() + 2 * 60 * 60 * 1000).toISOString(),
  title,
  presetId,
  trip: false,
  busy: false,
});
const preset = (id: number, title: string) => ({ id, title, archived: false }) as SelectPreset;
const presets = [preset(1, "Push"), preset(2, "Pull")];

describe("planLightOffers", () => {
  const now = local(2026, 12, 7, 8, 0);

  it("offers each planned day's first workout not started: 19:00 without history, never before its own start + 2 h", () => {
    const push = event(local(2026, 12, 7, 18), "Push day");
    const pull = event(local(2026, 12, 7, 19), "Pull", 2);
    const tomorrow = event(local(2026, 12, 8, 9), "Pull", 2);
    const offers = planLightOffers([pull, tomorrow, push], presets, new Set(), [], now);
    expect(offers.map(o => [o.event.id, o.preset.id, o.date])).toEqual([
      [push.id, 1, local(2026, 12, 7, 20, 0)],
      [tomorrow.id, 2, local(2026, 12, 8, 19, 0)],
    ]);
  });

  it("comes two hours after the usual start when there is history", () => {
    const starts = mondays([
      [10, 0],
      [10, 30],
      [11, 0],
    ]);
    const push = event(local(2026, 12, 7, 9), "Push");
    const [o] = planLightOffers([push], presets, new Set(), starts, now);
    expect(o.date).toEqual(local(2026, 12, 7, 12, 30));
  });

  it("passes over started workouts, events with no routine and times already gone", () => {
    const started = event(local(2026, 12, 8, 18), "Push");
    const noRoutine = event(local(2026, 12, 9, 18), "Walk", null);
    const later = event(local(2026, 12, 9, 19), "Pull", 2);
    const offers = planLightOffers(
      [started, noRoutine, later],
      presets,
      new Set([started.id]),
      [],
      now
    );
    expect(offers.map(o => o.event.id)).toEqual([later.id]);
    // Today at 19:00 is gone by 19:30
    const today = event(local(2026, 12, 7, 9), "Push");
    expect(planLightOffers([today], presets, new Set(), [], local(2026, 12, 7, 19, 30))).toEqual(
      []
    );
  });

  it("passes over a typed event named like a routine", () => {
    const typed = event(local(2026, 12, 8, 18), "Pull", null);
    expect(planLightOffers([typed], presets, new Set(), [], now)).toEqual([]);
  });

  it("only looks a week ahead", () => {
    const far = event(local(2026, 12, 15, 18), "Push");
    expect(planLightOffers([far], presets, new Set(), [], now)).toEqual([]);
  });

  it("marks trip days, at the time the lighter offer would have come", () => {
    const push = event(local(2026, 12, 7, 18), "Push day");
    const pull = event(local(2026, 12, 8, 9), "Pull", 2);
    const legs = event(local(2026, 12, 9, 9), "Push");
    const offers = planLightOffers(
      [push, pull, legs],
      presets,
      new Set(),
      [],
      now,
      new Set(["2026-12-07", "2026-12-08"])
    );
    expect(offers.map(o => [o.event.id, o.trip, o.date])).toEqual([
      [push.id, true, local(2026, 12, 7, 20, 0)],
      [pull.id, true, local(2026, 12, 8, 19, 0)],
      [legs.id, false, local(2026, 12, 9, 19, 0)],
    ]);
  });

  it("offers nothing on a busy day", () => {
    const push = event(local(2026, 12, 7, 18), "Push day");
    const legs = event(local(2026, 12, 9, 9), "Push");
    const offers = planLightOffers(
      [push, legs],
      presets,
      new Set(),
      [],
      now,
      new Set(),
      new Set(["2026-12-07"])
    );
    expect(offers.map(o => o.event.id)).toEqual([legs.id]);
  });

  it("stays on the day when the usual start is late", () => {
    const starts = mondays([
      [22, 30],
      [23, 0],
      [22, 45],
    ]);
    const late = event(local(2026, 12, 14, 22), "Push");
    const [o] = planLightOffers([late], presets, new Set(), starts, local(2026, 12, 13, 8));
    expect(o.date).toEqual(local(2026, 12, 14, 23, 30));
  });
});

describe("lightOfferContent", () => {
  it("names the workout and lists the lighter sets, one per line", () => {
    expect(
      lightOfferContent("Push day", ["Bench press 3 × 80 → 2 × 55 kg", "Dips 3 × 12 → 2 × 12"])
    ).toEqual({
      title: "Push day still waiting · try it lighter?",
      body: "Bench press 3 × 80 → 2 × 55 kg\nDips 3 × 12 → 2 × 12",
    });
  });

  it("asks without lines when the routine has none", () => {
    expect(lightOfferContent("", []).title).toBe("Workout still waiting · try it lighter?");
    expect(lightOfferContent("Push", []).body).toBe("A lighter version beats skipping it.");
  });
});

describe("planLightOffers with a fixed time", () => {
  const now = local(2026, 12, 7, 8, 0);
  const starts = mondays([
    [10, 0],
    [10, 30],
    [11, 0],
  ]);

  it("comes at the user's time instead of the habit, still never before the start + 2 h", () => {
    const morning = event(local(2026, 12, 7, 9), "Push");
    const evening = event(local(2026, 12, 8, 18), "Pull", 2);
    const offers = planLightOffers(
      [morning, evening],
      presets,
      new Set(),
      starts,
      now,
      new Set(),
      new Set(),
      { hour: 17, minute: 15 }
    );
    expect(offers.map(o => o.date)).toEqual([
      local(2026, 12, 7, 17, 15),
      local(2026, 12, 8, 20, 0),
    ]);
  });

  it("a trip day with nothing planned comes at the user's time too", () => {
    const trips = new Set(["2026-12-07"]);
    expect(
      planTravelOffers(trips, [], new Set(), starts, now, new Set(), { hour: 16, minute: 0 })
    ).toEqual([{ day: "2026-12-07", date: local(2026, 12, 7, 16, 0) }]);
  });
});

describe("planTravelOffers", () => {
  const now = local(2026, 12, 7, 8, 0);

  it("one a trip day with no logged workout: the lighter offer's time, else 19:00", () => {
    const push = event(local(2026, 12, 7, 18), "Push day");
    const trips = new Set(["2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-15"]);
    const offers = planLightOffers([push], presets, new Set(), [], now, trips);
    expect(planTravelOffers(trips, offers, new Set(["2026-12-09"]), [], now)).toEqual([
      // Planned: when the lighter offer would have come
      { day: "2026-12-07", date: local(2026, 12, 7, 20, 0) },
      // Nothing planned: the offer's default time
      { day: "2026-12-08", date: local(2026, 12, 8, 19, 0) },
    ]);
  });

  it("a planned workout already started leaves its trip day out", () => {
    const push = event(local(2026, 12, 8, 18), "Push");
    const trips = new Set(["2026-12-08"]);
    const offers = planLightOffers([push], presets, new Set([push.id]), [], now, trips);
    expect(planTravelOffers(trips, offers, new Set(["2026-12-08"]), [], now)).toEqual([]);
  });

  it("an unplanned day comes two hours after the usual start, and not once it's gone", () => {
    const starts = mondays([
      [10, 0],
      [10, 30],
      [11, 0],
    ]);
    const trips = new Set(["2026-12-07"]);
    expect(planTravelOffers(trips, [], new Set(), starts, now)).toEqual([
      { day: "2026-12-07", date: local(2026, 12, 7, 12, 30) },
    ]);
    expect(planTravelOffers(trips, [], new Set(), [], local(2026, 12, 7, 19, 30))).toEqual([]);
  });

  it("a busy day gets one too, at the offer's own time even with a workout planned", () => {
    const push = event(local(2026, 12, 8, 18), "Push");
    const busy = new Set(["2026-12-08", "2026-12-09", "2026-12-10"]);
    const offers = planLightOffers([push], presets, new Set(), [], now, new Set(), busy);
    expect(
      planTravelOffers(new Set(["2026-12-10"]), offers, new Set(["2026-12-09"]), [], now, busy)
    ).toEqual([
      { day: "2026-12-08", date: local(2026, 12, 8, 19, 0), busy: true },
      // On a trip as well: the trip's
      { day: "2026-12-10", date: local(2026, 12, 10, 19, 0) },
    ]);
  });
});

describe("travelOfferContent", () => {
  it("names the first bodyweight preset", () => {
    expect(
      travelOfferContent([
        { kind: "preset", id: 4, title: "Hotel circuit", color: "#fff" },
        { kind: "preset", id: 5, title: "Core", color: "#fff" },
      ])
    ).toEqual({ title: "Travel day", body: "Short on time? Try Hotel circuit" });
  });

  it("lists bodyweight exercises when no preset fits", () => {
    expect(
      travelOfferContent([
        { kind: "exercise", id: "squat", title: "Air squat" },
        { kind: "exercise", id: "push-up", title: "Push-up" },
      ])
    ).toEqual({ title: "Travel day", body: "Try a quick bodyweight set: Air squat, Push-up" });
  });

  it("calls a busy day a busy day", () => {
    expect(travelOfferContent([], true)).toEqual({
      title: "Busy day",
      body: "Short on time? A quick bodyweight set still counts.",
    });
  });

  it("still nudges with nothing to suggest", () => {
    expect(travelOfferContent([])).toEqual({
      title: "Travel day",
      body: "Short on time? A quick bodyweight set still counts.",
    });
  });
});

describe("lightOfferTap", () => {
  const data = { type: "light-offer", eventId: 4, presetId: 2 };
  const BODY = "expo.modules.notifications.actions.DEFAULT";

  it("opens the routine's page on a tap on the notification itself, starting nothing", () => {
    expect(lightOfferTap(BODY, data)).toEqual({ kind: "routine", presetId: 2 });
  });
  it("starts the Lighter version from its button", () => {
    expect(lightOfferTap(START_LIGHTER, data)).toEqual({
      kind: "lighter",
      eventId: 4,
      presetId: 2,
    });
  });
  it("does nothing on Not today or without the ids", () => {
    expect(lightOfferTap(NOT_TODAY, data)).toEqual({ kind: "none" });
    expect(lightOfferTap(BODY, { type: "light-offer" })).toEqual({ kind: "none" });
    expect(lightOfferTap(START_LIGHTER, { presetId: 2 })).toEqual({ kind: "none" });
  });
});
