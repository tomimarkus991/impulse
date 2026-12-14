import { describe, expect, it } from "@jest/globals";
import { isUnfinished, pausedReminderPlan, reminderPlan, unfinishedAt } from "../unfinished";

const start = "2026-12-02T08:00:00.000Z";

describe("isUnfinished", () => {
  it("turns true six hours after the start", () => {
    expect(isUnfinished(start, new Date("2026-12-02T13:59:59.000Z"))).toBe(false);
    expect(isUnfinished(start, new Date("2026-12-02T14:00:00.000Z"))).toBe(true);
  });
});

describe("unfinishedAt", () => {
  it("is six hours after the start", () => {
    expect(unfinishedAt(start).toISOString()).toBe("2026-12-02T14:00:00.000Z");
  });
});

describe("reminderPlan", () => {
  const active = { id: "w1", startedAt: start };

  it("schedules for a new active workout", () => {
    expect(reminderPlan(null, active)).toEqual({ cancel: false, schedule: true });
  });
  it("keeps the reminder of the same workout", () => {
    expect(reminderPlan({ workoutId: "w1", notificationId: "n1" }, active)).toEqual({
      cancel: false,
      schedule: false,
    });
  });
  it("retries a reminder that couldn't be scheduled", () => {
    expect(reminderPlan({ workoutId: "w1", notificationId: null }, active)).toEqual({
      cancel: false,
      schedule: true,
    });
  });
  it("cancels when the workout is finished, discarded or gone", () => {
    expect(reminderPlan({ workoutId: "w1", notificationId: "n1" }, null)).toEqual({
      cancel: true,
      schedule: false,
    });
  });
  it("replaces the reminder of another workout", () => {
    expect(reminderPlan({ workoutId: "w0", notificationId: "n0" }, active)).toEqual({
      cancel: true,
      schedule: true,
    });
  });
  it("does nothing without a workout or a reminder", () => {
    expect(reminderPlan(null, null)).toEqual({ cancel: false, schedule: false });
  });
});

describe("pausedReminderPlan", () => {
  const p1 = "2026-12-14T10:00:00.000Z";
  const p2 = "2026-12-14T15:00:00.000Z";
  const stored = { workoutId: "w1", pausedAt: p1, notificationId: "n1" };

  it("schedules one for a new pause", () => {
    expect(pausedReminderPlan(null, { id: "w1", pausedAt: p1 })).toEqual({
      cancel: false,
      schedule: true,
    });
  });

  it("leaves the one for the same pause", () => {
    expect(pausedReminderPlan(stored, { id: "w1", pausedAt: p1 })).toEqual({
      cancel: false,
      schedule: false,
    });
  });

  it("cancels it on resume", () => {
    expect(pausedReminderPlan(stored, { id: "w1", pausedAt: null })).toEqual({
      cancel: true,
      schedule: false,
    });
  });

  it("replaces it for the next pause", () => {
    expect(pausedReminderPlan(stored, { id: "w1", pausedAt: p2 })).toEqual({
      cancel: true,
      schedule: true,
    });
  });

  it("cancels it once the workout is finished", () => {
    expect(pausedReminderPlan(stored, null)).toEqual({ cancel: true, schedule: false });
  });

  it("retries one that couldn't be scheduled", () => {
    expect(
      pausedReminderPlan({ ...stored, notificationId: null }, { id: "w1", pausedAt: p1 })
    ).toEqual({ cancel: false, schedule: true });
  });
});
