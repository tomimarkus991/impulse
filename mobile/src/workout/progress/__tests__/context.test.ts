import { describe, expect, it } from "@jest/globals";
import type { SegmentDraft } from "../../types";
import { sessionContext, stalledWeeks } from "../context";

describe("sessionContext", () => {
  it("joins readiness, RPE, feel tags and rest", () => {
    expect(sessionContext({ readiness: 2, rpe: 8, tags: '["hard","slow"]', restSec: 45 }))
      .toBe("Tired · Effort 8/10 · Hard · 45 s rest");
  });
  it("adds the best set's reps in reserve after the effort", () => {
    const segments: SegmentDraft[] = [
      { kind: "full", side: "both", reps: 8, seconds: null, loadKg: 10, bands: [] },
    ];
    expect(
      sessionContext({
        readiness: 2,
        rpe: 8,
        tags: "[]",
        restSec: 45,
        reserve: 2,
        segments: segments,
      })
    ).toBe("Tired · Effort 8/10 · 2 left · 45 s rest");
  });
  it("scales a hold's reserve to its time", () => {
    const segments: SegmentDraft[] = [
      { kind: "full", side: "both", reps: null, seconds: 30, loadKg: null, bands: [] },
    ];
    expect(sessionContext({ reserve: 1, segments: segments })).toBe("5 s left");
  });
  it("is null when nothing was logged", () => {
    expect(sessionContext({ readiness: null, rpe: null, tags: "[]", restSec: null })).toBeNull();
    expect(sessionContext({})).toBeNull();
  });
});

describe("stalledWeeks", () => {
  const now = new Date("2026-12-07T10:00:00");
  it("counts weeks since the last PR once it is 6 or more and the exercise is still trained", () => {
    expect(stalledWeeks("2026-10-20T08:00:00.000Z", "2026-12-04T08:00:00.000Z", now)).toBe(7);
  });
  it("is null when the PR is recent, the exercise was left alone, or there is no PR", () => {
    expect(stalledWeeks("2026-11-20T08:00:00.000Z", "2026-12-04T08:00:00.000Z", now)).toBeNull();
    expect(stalledWeeks("2026-06-01T08:00:00.000Z", "2026-09-01T08:00:00.000Z", now)).toBeNull();
    expect(stalledWeeks(null, "2026-12-04T08:00:00.000Z", now)).toBeNull();
  });
});
