import { describe, expect, it } from "@jest/globals";
import {
  RPE_AIMS,
  RPE_VALUES,
  pillRpe,
  repsLeft,
  repsLeftSpan,
  rpeByEvent,
  rpeInfo,
  withRpeLabel,
} from "../rpe";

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

describe("reps left", () => {
  it("reads the scale's sentences as numbers", () => {
    expect(repsLeft(4)).toBeNull();
    expect(repsLeft(5)).toEqual([4, 6]);
    expect(repsLeft(6)).toEqual([4, 6]);
    expect(repsLeft(7)).toEqual([2, 3]);
    expect(repsLeft(8)).toEqual([2, 2]);
    expect(repsLeft(9)).toEqual([1, 1]);
    expect(repsLeft(10)).toEqual([0, 0]);
  });

  it("spans every effort of a range", () => {
    expect(repsLeftSpan(6, 8)).toBe("2–6");
    expect(repsLeftSpan(7, 9)).toBe("1–3");
    expect(repsLeftSpan(9, 9)).toBe("1");
  });

  it("gives What to aim for the scale's reps left", () => {
    expect(RPE_AIMS[0].text).toBe("Hard, with 2–6 reps left on most sets");
    for (const aim of RPE_AIMS) {
      const counted = aim.text.match(/(\d+(?:–\d+)?) reps? left/);
      if (!counted) continue;
      const [from, to = from] = aim.range.split("–").map(Number);
      expect(counted[1]).toBe(repsLeftSpan(from, to));
    }
  });
});
