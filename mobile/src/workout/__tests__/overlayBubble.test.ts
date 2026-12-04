import { describe, expect, it } from "@jest/globals";
import {
  nextOverlaySnooze,
  overlayBubbleFor,
  parseOverlayPref,
  parseOverlaySnooze,
  shouldAskOverlay,
} from "../overlayBubble";

const active = { startedAt: "2026-12-02T10:00:00.000Z", pausedAt: null, pausedMs: 0 };
const base = {
  active,
  enabled: true,
  title: "Pull",
  color: "#BE6404",
  setsRatio: 0.25,
  timer: null,
  url: "project-impulse-dev:///workout/w1",
};

describe("overlayBubbleFor", () => {
  it("shows the workout clock while training", () => {
    expect(overlayBubbleFor(base)).toEqual({
      title: "Pull",
      color: "#BE6404",
      startedAtMs: Date.parse(active.startedAt),
      setsRatio: 0.25,
      restEndsAtMs: 0,
      restTotalSec: 0,
      restNext: "",
      restSet: "",
      url: base.url,
    });
  });

  it("splits the rest body into the next exercise and set", () => {
    const bubble = overlayBubbleFor({
      ...base,
      timer: { endsAt: "2026-12-02T10:05:00.000Z", body: "Next: Chin-up · set 3", totalSec: 90 },
    });
    expect(bubble).toMatchObject({
      restEndsAtMs: Date.parse("2026-12-02T10:05:00.000Z"),
      restTotalSec: 90,
      restNext: "next Chin-up",
      restSet: "set 3",
    });
  });

  it("keeps a rest without a next set", () => {
    const bubble = overlayBubbleFor({
      ...base,
      timer: { endsAt: "2026-12-02T10:05:00.000Z", body: "Last set done" },
    });
    expect(bubble).toMatchObject({ restNext: "Last set done", restSet: "", restTotalSec: 0 });
  });

  it("is null without an active workout or when off", () => {
    expect(overlayBubbleFor({ ...base, active: null })).toBeNull();
    expect(overlayBubbleFor({ ...base, enabled: false })).toBeNull();
  });

  it("hides while the workout is paused", () => {
    const paused = { ...active, pausedAt: "2026-12-02T10:20:00.000Z" };
    expect(overlayBubbleFor({ ...base, active: paused })).toBeNull();
  });

  it("counts the clock from a start moved later by the time paused", () => {
    const resumed = { ...active, pausedMs: 4 * 60_000 };
    expect(overlayBubbleFor({ ...base, active: resumed })?.startedAtMs).toBe(
      Date.parse(active.startedAt) + 4 * 60_000
    );
  });

  it("keeps the ratio between 0 and 1", () => {
    expect(overlayBubbleFor({ ...base, setsRatio: 1.4 })?.setsRatio).toBe(1);
  });
});

describe("overlay preference", () => {
  it("reads only on and off", () => {
    expect(parseOverlayPref("on")).toBe("on");
    expect(parseOverlayPref("off")).toBe("off");
    expect(parseOverlayPref(null)).toBeNull();
    expect(parseOverlayPref("yes")).toBeNull();
  });
});

describe("asking for the bubble", () => {
  const now = new Date("2026-12-04T10:00:00.000Z");
  const ask = { available: true, hasActive: true, allowed: false, snooze: null, now };

  it("asks during a workout while Android hasn't allowed it", () => {
    expect(shouldAskOverlay(ask)).toBe(true);
    expect(shouldAskOverlay({ ...ask, allowed: true })).toBe(false);
    expect(shouldAskOverlay({ ...ask, hasActive: false })).toBe(false);
    expect(shouldAskOverlay({ ...ask, available: false })).toBe(false);
  });

  it("waits out a snooze, then asks again", () => {
    const snooze = { count: 1, until: "2026-12-07T10:00:00.000Z" };
    expect(shouldAskOverlay({ ...ask, snooze })).toBe(false);
    expect(shouldAskOverlay({ ...ask, snooze, now: new Date("2026-12-07T10:00:00.000Z") })).toBe(
      true
    );
  });

  it("snoozes 3, 5, 7, 10, then every 14 days", () => {
    const days: number[] = [];
    let snooze = null;
    for (let i = 0; i < 7; i++) {
      snooze = nextOverlaySnooze(snooze, now);
      days.push((Date.parse(snooze.until) - now.getTime()) / 86_400_000);
    }
    expect(days).toEqual([3, 5, 7, 10, 14, 14, 14]);
    expect(snooze?.count).toBe(7);
  });

  it("reads a stored snooze, or nothing", () => {
    const snooze = { count: 2, until: "2026-12-09T10:00:00.000Z" };
    expect(parseOverlaySnooze(JSON.stringify(snooze))).toEqual(snooze);
    expect(parseOverlaySnooze(null)).toBeNull();
    expect(parseOverlaySnooze("off")).toBeNull();
  });
});
