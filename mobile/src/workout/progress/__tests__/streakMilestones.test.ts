import { describe, expect, it } from "@jest/globals";
import { milestoneProgress } from "../streakMilestones";

describe("milestoneProgress", () => {
  it("starts at nothing on the way to 4 weeks", () => {
    expect(milestoneProgress(0)).toEqual({
      next: 4,
      toGo: 4,
      progress: 0,
      reached: [],
      shown: [4, 8, 12, 26, 52],
    });
  });
  it("counts from 0 to the first milestone", () => {
    expect(milestoneProgress(3)).toMatchObject({ next: 4, toGo: 1, progress: 0.75 });
  });
  it("starts over from a milestone once it is reached", () => {
    expect(milestoneProgress(4)).toMatchObject({ next: 8, toGo: 4, progress: 0, reached: [4] });
  });
  it("counts from the previous milestone to the next", () => {
    expect(milestoneProgress(9)).toMatchObject({
      next: 12,
      toGo: 3,
      progress: 0.25,
      reached: [4, 8],
    });
  });
  it("shows bigger milestones once the first five are all reached", () => {
    expect(milestoneProgress(52)).toEqual({
      next: 78,
      toGo: 26,
      progress: 0,
      reached: [4, 8, 12, 26, 52],
      shown: [78, 104, 156, 208, 260],
    });
  });
  it("keeps the set while some of it is still ahead", () => {
    expect(milestoneProgress(110)).toMatchObject({
      next: 156,
      shown: [78, 104, 156, 208, 260],
    });
  });
  it("goes on a year at a time past five years", () => {
    expect(milestoneProgress(260)).toMatchObject({
      next: 312,
      toGo: 52,
      shown: [312, 364, 416, 468, 520],
    });
  });
});
