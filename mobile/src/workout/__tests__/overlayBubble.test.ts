import { describe, expect, it } from "@jest/globals";
import { overlayBubbleFor, parseOverlayPref, shouldAskOverlay } from "../overlayBubble";

const active = { startedAt: "2026-12-02T10:00:00.000Z" };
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

  it("asks once, during a workout, where the bubble exists", () => {
    expect(shouldAskOverlay(null, true, true)).toBe(true);
    expect(shouldAskOverlay("off", true, true)).toBe(false);
    expect(shouldAskOverlay("on", true, true)).toBe(false);
    expect(shouldAskOverlay(null, false, true)).toBe(false);
    expect(shouldAskOverlay(null, true, false)).toBe(false);
  });
});
