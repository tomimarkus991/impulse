import { describe, expect, it } from "@jest/globals";
import { format } from "date-fns";
import {
  eventSubline,
  weekDays,
  weekStartOf,
  weekTitle,
  workoutMinutes,
  workoutSpan,
  monthOfWeek,
  monthChips,
  weekForMonth,
} from "../week";

const day = (iso: string) => new Date(`${iso}T12:00:00`);
const ymd = (d: Date) => format(d, "yyyy-MM-dd");

describe("weekStartOf", () => {
  it("is the Monday of the week", () => {
    expect(ymd(weekStartOf(day("2026-12-02")))).toBe("2026-11-30"); // Wednesday
  });

  it("treats Sunday as the last day of the week", () => {
    expect(ymd(weekStartOf(day("2026-12-06")))).toBe("2026-11-30");
  });

  it("keeps a Monday as its own week start", () => {
    expect(ymd(weekStartOf(day("2026-11-30")))).toBe("2026-11-30");
  });
});

describe("weekDays", () => {
  it("lists Monday to Sunday", () => {
    const days = weekDays(day("2026-12-02"));
    expect(days.map(ymd)).toEqual([
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]);
    expect(days.map(d => format(d, "EEE"))).toEqual([
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri",
      "Sat",
      "Sun",
    ]);
  });
});

describe("weekTitle", () => {
  it("names the month once inside one month", () => {
    expect(weekTitle(day("2026-12-09"))).toBe("7–13 Dec");
  });

  it("names both months when the week spans two", () => {
    expect(weekTitle(day("2026-12-02"))).toBe("30 Nov – 6 Dec");
  });

  it("spans a new year", () => {
    expect(weekTitle(day("2026-12-30"))).toBe("28 Dec – 3 Jan");
  });
});

describe("workoutMinutes", () => {
  it("is the minutes between start and finish, rounded as the finish page rounds them", () => {
    expect(workoutMinutes("2026-12-02T10:00:00.000Z", "2026-12-02T10:52:40.000Z")).toBe(53);
    expect(workoutMinutes("2026-12-02T10:00:00.000Z", "2026-12-02T10:52:20.000Z")).toBe(52);
  });

  it("matches the finish page's 2 h 28 min for 2:27:58 trained", () => {
    // 13:03:00 to 15:41:58 with 11 min paused: 2:27:58 trained
    expect(
      workoutMinutes("2026-12-28T11:03:00.000Z", "2026-12-28T13:41:58.000Z", 11 * 60_000)
    ).toBe(148);
  });

  it("is at least one minute", () => {
    expect(workoutMinutes("2026-12-02T10:00:00.000Z", "2026-12-02T10:00:20.000Z")).toBe(1);
  });

  it("is null without a finish time", () => {
    expect(workoutMinutes("2026-12-02T10:00:00.000Z", null)).toBeNull();
  });

  it("leaves out the time paused", () => {
    expect(
      workoutMinutes("2026-12-02T10:00:00.000Z", "2026-12-02T11:00:00.000Z", 20 * 60_000)
    ).toBe(40);
  });
});

describe("workoutSpan", () => {
  const t = (h: number, m: number) => new Date(2026, 11, 28, h, m).toISOString();
  it("is the clock span from start to finish", () =>
    expect(workoutSpan(t(13, 3), t(14, 15))).toBe("13:03–14:15"));
  it("says the span holds a pause, which the minutes leave out", () =>
    expect(workoutSpan(t(13, 3), t(15, 43), 11 * 60_000 + 20_000)).toBe(
      "13:03–15:43 · paused 11 min"
    ));
  it("leaves out a pause under a minute, as the finish page does", () =>
    expect(workoutSpan(t(13, 3), t(14, 15), 40_000)).toBe("13:03–14:15"));
});

describe("eventSubline", () => {
  it("puts an app workout's start time first", () => {
    const startedAt = new Date(2026, 11, 13, 18, 30).toISOString();
    expect(eventSubline({ status: "finished", minutes: 52, exerciseCount: 6, startedAt })).toBe(
      "✓ Done · 18:30 · 52 min"
    );
  });

  it("shows done with the duration", () => {
    expect(eventSubline({ status: "finished", minutes: 52, exerciseCount: 6 })).toBe(
      "✓ Done · 52 min"
    );
  });

  it("shows the distance of a run before its time", () => {
    expect(
      eventSubline({ status: "finished", minutes: 26, exerciseCount: 1, distanceM: 5200 })
    ).toBe("✓ Done · 5.2 km · 26 min");
  });

  it("shows done alone when the duration is unknown", () => {
    expect(eventSubline({ status: "finished", minutes: null, exerciseCount: 6 })).toBe("✓ Done");
  });

  it("shows a cancelled session as not trained", () => {
    expect(eventSubline({ status: "cancelled", minutes: null, exerciseCount: 6 })).toBe(
      "Didn't train"
    );
  });

  it("says sick and injured outcomes in words", () => {
    expect(eventSubline({ status: "sick", minutes: null, exerciseCount: 6 })).toBe("Sick");
    expect(
      eventSubline({ status: "injured", minutes: null, exerciseCount: 6, note: "elbow" })
    ).toBe("Injured · elbow");
  });

  it("shows a day outcome with its note", () => {
    expect(
      eventSubline({ status: "cancelled", minutes: null, exerciseCount: 6, note: "knee pain" })
    ).toBe("Didn't train · knee pain");
    expect(eventSubline({ status: "didnt_rest", minutes: null, exerciseCount: null })).toBe(
      "Didn't rest"
    );
  });

  it("counts the template's exercises otherwise", () => {
    expect(eventSubline({ status: undefined, minutes: null, exerciseCount: 6 })).toBe(
      "6 exercises"
    );
  });

  it("says a running workout is in progress, since when for an app workout", () => {
    expect(
      eventSubline({
        status: "active",
        minutes: null,
        exerciseCount: 1,
        startedAt: "2026-12-14T18:30:00",
      })
    ).toBe("In progress · since 18:30");
    expect(eventSubline({ status: "active", minutes: null, exerciseCount: 1 })).toBe("In progress");
  });

  it("shows nothing without a template", () => {
    expect(eventSubline({ status: undefined, minutes: null, exerciseCount: null })).toBeNull();
    expect(eventSubline({ status: undefined, minutes: null, exerciseCount: 0 })).toBeNull();
  });
});

describe("monthOfWeek", () => {
  it("opens on today's month when the week holds today", () => {
    // 30 Nov – 6 Dec, today 1 Dec → December, not the Monday's November
    expect(monthOfWeek(new Date(2026, 10, 30), new Date(2026, 11, 1)).getMonth()).toBe(11);
    // 27 Jul – 2 Aug, today 1 Aug → August, though most of the week is July
    expect(monthOfWeek(new Date(2026, 6, 27), new Date(2026, 7, 1)).getMonth()).toBe(7);
  });
  it("otherwise opens on the month holding most of the week", () => {
    // 27 Jul – 2 Aug: Thursday is 30 Jul → July
    expect(monthOfWeek(new Date(2026, 6, 27), new Date(2026, 11, 1)).getMonth()).toBe(6);
    // 29 Jun – 5 Jul: Thursday is 2 Jul → July
    expect(monthOfWeek(new Date(2026, 5, 29), new Date(2026, 11, 1)).getMonth()).toBe(6);
  });
});

describe("weekForMonth", () => {
  const today = day("2026-12-06");
  it("is today's week for the current month", () => {
    expect(ymd(weekForMonth(new Date(2026, 11, 1), today))).toBe("2026-11-30");
  });
  it("is the first week whose Thursday is in the month, so the header names that month", () => {
    // Jan 2027 starts on a Friday: 28 Dec – 3 Jan is mostly December, so 4–10 Jan
    expect(ymd(weekForMonth(new Date(2027, 0, 1), today))).toBe("2027-01-04");
    // Oct 2026 starts on a Thursday: 28 Sep – 4 Oct already belongs to October
    expect(ymd(weekForMonth(new Date(2026, 9, 1), today))).toBe("2026-09-28");
    const jan = weekForMonth(new Date(2027, 0, 1), today);
    expect(monthOfWeek(jan, today).getMonth()).toBe(0);
  });
});

describe("monthChips", () => {
  it("puts a year chip first and before each January", () => {
    const chips = monthChips(new Date(2026, 11, 15), 2, 2).map(c =>
      c.kind === "year" ? String(c.year) : format(c.month, "MMM")
    );
    expect(chips).toEqual(["2026", "Oct", "Nov", "Dec", "2027", "Jan", "Feb"]);
  });
});
