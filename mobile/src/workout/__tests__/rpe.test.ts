import { describe, expect, it } from "@jest/globals";
import { RPE_VALUES, rpeInfo } from "../rpe";

describe("rpeInfo", () => {
  it("matches the spec table", () => {
    expect(rpeInfo(1)).toMatchObject({ word: "Very easy", sentence: "Barely any effort" });
    expect(rpeInfo(4)).toMatchObject({
      word: "Easy",
      sentence: "You could have kept going for a long time",
    });
    expect(rpeInfo(6)).toMatchObject({
      word: "Moderate",
      sentence: "You could have done 4–6 more reps",
    });
    expect(rpeInfo(7)).toMatchObject({
      word: "Hard",
      sentence: "You could have done 2–3 more reps",
    });
    expect(rpeInfo(8)).toMatchObject({ word: "Hard", sentence: "You could have done 2 more reps" });
    expect(rpeInfo(9)).toMatchObject({ word: "Very hard", sentence: "Maybe 1 more rep" });
    expect(rpeInfo(10)).toMatchObject({ word: "Max effort", sentence: "Nothing left" });
  });
  it("gives every value a colour, green to red", () => {
    expect(RPE_VALUES).toHaveLength(10);
    for (const n of RPE_VALUES) expect(rpeInfo(n).color).toMatch(/^#[0-9A-F]{6}$/i);
    expect(rpeInfo(1).color).not.toBe(rpeInfo(10).color);
  });
});
