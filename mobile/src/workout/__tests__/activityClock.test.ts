import { describe, expect, it } from "@jest/globals";
import {
  elapsedSec,
  formatClock,
  formatDuration,
  formatStart,
  isActivity,
  loggedSeconds,
  pauseClock,
  resumeClock,
  startAtTime,
  startClock,
  STARTED_AGO_MIN,
} from "../activityClock";

const MIN = 60_000;

describe("isActivity", () => {
  it("is a duration or distance exercise", () => {
    expect(isActivity("duration")).toBe(true);
    expect(isActivity("distance")).toBe(true);
    expect(isActivity("reps")).toBe(false);
    expect(isActivity("time")).toBe(false);
  });

  it("isn't a timed warm-up row", () => {
    expect(isActivity("duration", true)).toBe(false);
  });
});

describe("elapsedSec", () => {
  it("counts from the start", () => {
    expect(elapsedSec(startClock("we", 0), 5 * MIN + 30_500)).toBe(330);
  });

  it("stands still while paused", () => {
    const c = pauseClock(startClock("we", 0), 10 * MIN);
    expect(elapsedSec(c, 10 * MIN)).toBe(600);
    expect(elapsedSec(c, 40 * MIN)).toBe(600);
  });

  it("leaves pauses out after resuming", () => {
    let c = startClock("we", 0);
    c = pauseClock(c, 10 * MIN);
    c = resumeClock(c, 15 * MIN);
    c = pauseClock(c, 20 * MIN);
    c = resumeClock(c, 30 * MIN);
    expect(elapsedSec(c, 40 * MIN)).toBe(25 * 60);
  });

  it("ignores a second pause or resume", () => {
    const paused = pauseClock(startClock("we", 0), MIN);
    expect(pauseClock(paused, 2 * MIN)).toBe(paused);
    const running = startClock("we", 0);
    expect(resumeClock(running, MIN)).toBe(running);
  });

  it("is never negative, e.g. after the phone's clock moved back", () => {
    expect(elapsedSec(startClock("we", 10 * MIN), 0)).toBe(0);
  });
});

describe("formatClock", () => {
  it("is h:mm:ss", () => {
    expect(formatClock(0)).toBe("0:00:00");
    expect(formatClock(425)).toBe("0:07:05");
    expect(formatClock(4320)).toBe("1:12:00");
  });
});

describe("formatStart", () => {
  it("is the local time as HH:MM", () => {
    expect(formatStart(new Date(2026, 11, 12, 8, 5).getTime())).toBe("08:05");
  });
});

describe("loggedSeconds", () => {
  it("rounds a duration to whole minutes, at least 1", () => {
    expect(loggedSeconds("duration", 4319)).toBe(4320);
    expect(loggedSeconds("duration", 89)).toBe(60);
    expect(loggedSeconds("duration", 90)).toBe(120);
    expect(loggedSeconds("duration", 10)).toBe(60);
  });

  it("keeps a run's exact time", () => {
    expect(loggedSeconds("distance", 1570)).toBe(1570);
  });
});

describe("formatDuration", () => {
  it("is minutes, with hours past one", () => {
    expect(formatDuration(45 * 60)).toBe("45 min");
    expect(formatDuration(60 * 60)).toBe("1 h");
    expect(formatDuration(72 * 60)).toBe("1 h 12 min");
  });
});

describe("forgot to start", () => {
  const now = new Date(2026, 11, 16, 21, 0).getTime();

  it("offers 10, 20 and 30 minutes ago", () => {
    expect(STARTED_AGO_MIN).toEqual([10, 20, 30]);
  });

  it("starts the clock at a picked time today, so it counts from then", () => {
    const at = startAtTime(new Date(2026, 0, 1, 20, 35), now);
    expect(formatStart(at)).toBe("20:35");
    expect(elapsedSec(startClock("we", at), now)).toBe(25 * 60);
  });

  it("never starts in the future: a later time is now", () => {
    expect(startAtTime(new Date(2026, 11, 16, 21, 30), now)).toBe(now);
  });
});
