import { describe, expect, it } from "@jest/globals";
import { formatKm, formatPace, formatRun, formatRunTime, runDraft, speedKmh } from "../run";

describe("run numbers", () => {
  it("formats km without trailing zeros", () => {
    expect(formatKm(5200)).toBe("5.2");
    expect(formatKm(10000)).toBe("10");
    expect(formatKm(5125)).toBe("5.13");
  });

  it("formats the time, with hours past an hour", () => {
    expect(formatRunTime(26 * 60 + 10)).toBe("26:10");
    expect(formatRunTime(3900)).toBe("1:05:00");
  });

  it("calculates the average speed and pace", () => {
    expect(speedKmh(5200, 26 * 60 + 10)).toBe(11.9);
    expect(formatPace(5200, 26 * 60 + 10)).toBe("5:02 /km");
  });

  it("has no speed or pace without both distance and time", () => {
    expect(speedKmh(5200, null)).toBeNull();
    expect(formatPace(null, 600)).toBeNull();
  });
});

describe("formatRun", () => {
  it("shows distance, time, speed and heart rate", () => {
    expect(formatRun({ distanceM: 5200, seconds: 26 * 60 + 10, avgHr: 148 })).toBe(
      "5.2 km · 26:10 · 11.9 km/h · 148 bpm"
    );
  });

  it("leaves out what is missing", () => {
    expect(formatRun({ distanceM: 5000, seconds: null, avgHr: null })).toBe("5 km");
    expect(formatRun({ distanceM: null, seconds: null, avgHr: null })).toBe("—");
  });
});

describe("runDraft", () => {
  it("is one full segment with the run's numbers", () => {
    expect(runDraft(5200, 1570, 148).segments).toEqual([
      expect.objectContaining({ distanceM: 5200, seconds: 1570, avgHr: 148, reps: null }),
    ]);
  });
});
