import { describe, expect, it } from "@jest/globals";
import { tallyPath } from "../clockRoll";

describe("tallyPath", () => {
  it("counts through each second of a ± 5 s change", () => {
    expect(tallyPath(12, 17)).toEqual([13, 14, 15, 16, 17]);
    expect(tallyPath(17, 12)).toEqual([16, 15, 14, 13, 12]);
    expect(tallyPath(8, 5)).toEqual([7, 6, 5]);
  });

  it("goes straight to a normal tick, a new step or a new half", () => {
    expect(tallyPath(12, 11)).toEqual([11]);
    expect(tallyPath(1, 30)).toEqual([30]);
    expect(tallyPath(1, 15)).toEqual([15]);
    expect(tallyPath(12, 12)).toEqual([]);
  });
});
