import { describe, expect, it } from "@jest/globals";
import { milestoneProgress } from "../streakMilestones";

describe("milestoneProgress", () => {
  it("starts at nothing on the way to 4 weeks", () => {
    expect(milestoneProgress(0)).toEqual({ next: 4, toGo: 4, progress: 0, reached: [] });
  });
  it("counts from 0 to the first milestone", () => {
    expect(milestoneProgress(3)).toEqual({ next: 4, toGo: 1, progress: 0.75, reached: [] });
  });
  it("starts over from a milestone once it is reached", () => {
    expect(milestoneProgress(4)).toEqual({ next: 8, toGo: 4, progress: 0, reached: [4] });
  });
  it("counts from the previous milestone to the next", () => {
    expect(milestoneProgress(9)).toEqual({ next: 12, toGo: 3, progress: 0.25, reached: [4, 8] });
  });
  it("has no next milestone at 52 weeks", () => {
    expect(milestoneProgress(52)).toEqual({
      next: null,
      toGo: 0,
      progress: 1,
      reached: [4, 8, 12, 26, 52],
    });
  });
  it("keeps every milestone reached past 52 weeks", () => {
    expect(milestoneProgress(60)).toMatchObject({ next: null, reached: [4, 8, 12, 26, 52] });
  });
});
