import { describe, expect, it } from "@jest/globals";
import { defaultTab, noProgress, todayFor } from "../exerciseSheet";
import type { TodaySets } from "../progress/todayEstimate";

const sets = (workoutId: string): TodaySets => ({
  workoutId,
  startedAt: "2027-01-02T08:00:00.000Z",
  bodyweightKg: null,
  logged: [],
  open: [],
});

describe("defaultTab", () => {
  it("opens on Progress from the workout card's chart button", () => {
    expect(defaultTab("chart")).toBe("progress");
  });

  it("opens on About from everywhere else", () => {
    for (const entry of ["name", "library", "preset", "group", "warmup"] as const)
      expect(defaultTab(entry)).toBe("about");
  });
});

describe("todayFor", () => {
  const card = sets("card");
  const running = sets("running");
  const published = (id: string) => (id === "pull" || id === "row" ? running : null);

  it("uses the caller's sets while the sheet shows their exercise", () => {
    expect(todayFor("pull", { exerciseId: "pull", sets: card }, published)).toBe(card);
  });

  it("uses the running workout's sets for a step tapped on the sheet", () => {
    expect(todayFor("row", { exerciseId: "pull", sets: card }, published)).toBe(running);
  });

  it("uses the running workout's sets when the caller has none", () => {
    expect(todayFor("pull", undefined, published)).toBe(running);
  });

  it("is null with no workout running", () => {
    expect(todayFor("dip", undefined, published)).toBeNull();
  });
});

describe("noProgress", () => {
  it("is true with no past session and nothing today", () => {
    expect(noProgress(0, null)).toBe(true);
  });

  it("is false once there is a past session or a value today", () => {
    expect(noProgress(1, null)).toBe(false);
    expect(noProgress(0, 8)).toBe(false);
  });
});
