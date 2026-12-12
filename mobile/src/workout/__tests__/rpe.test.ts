import { describe, expect, it } from "@jest/globals";
import { RPE_VALUES, pillRpe, rpeByEvent, rpeInfo, withRpeLabel } from "../rpe";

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

describe("calendar cards", () => {
  it("maps events to effort, skipping workouts without an answer", () => {
    const map = rpeByEvent([
      { eventId: 1, rpe: 7 },
      { eventId: 2, rpe: null },
      { eventId: 3, rpe: 1 },
    ]);
    expect([...map]).toEqual([
      [1, 7],
      [3, 1],
    ]);
  });
  it("appends the effort to a card's label only when set", () => {
    expect(withRpeLabel("Push, 45 min", 7)).toBe("Push, 45 min, effort 7 of 10, Hard");
    expect(withRpeLabel("Push", undefined)).toBe("Push");
  });
  it("shows the pill effort only when no outcome icon is on the day", () => {
    expect(pillRpe(null, 9)).toBe(9);
    expect(pillRpe("bandage", 9)).toBeNull();
    expect(pillRpe(null, undefined)).toBeNull();
  });
});
