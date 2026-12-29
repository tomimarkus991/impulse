import { describe, expect, it } from "@jest/globals";
import { allWorkoutsEmpty, guideState } from "../guideState";

const row = { section: "main" };

describe("guideState", () => {
  it("shows the cards on an empty preset, guide done or not", () => {
    expect(guideState({ title: "Pull" }, [], false)).toBe("cards");
    expect(guideState({ title: "Pull" }, [], true)).toBe("cards");
  });

  it("shows the slim rows once it has an exercise, until the guide is done", () => {
    expect(guideState({ title: "Pull" }, [row], false)).toBe("slim");
    expect(guideState({ title: "Pull" }, [row], true)).toBeNull();
  });

  it("stays away from Rest, mobility routines and a preset named Warm-up", () => {
    for (const title of ["Rest", "Hips mobility", "Warm-up", "warm up"]) {
      expect(guideState({ title }, [], false)).toBeNull();
      expect(guideState({ title }, [row], false)).toBeNull();
    }
  });

  it("shows nothing before the preset loads", () => {
    expect(guideState(undefined, [], false)).toBeNull();
  });
});

describe("allWorkoutsEmpty", () => {
  const preset = (id: number, title: string, archived = false) => ({ id, title, archived });
  const starters = [preset(1, "Push"), preset(2, "Pull"), preset(3, "Legs"), preset(4, "Rest")];

  it("is true while every preset but Rest is empty", () => {
    expect(allWorkoutsEmpty(starters, new Map())).toBe(true);
    expect(allWorkoutsEmpty(starters, new Map([[4, 2]]))).toBe(true);
  });

  it("is false once any of them has an exercise", () => {
    expect(allWorkoutsEmpty(starters, new Map([[2, 1]]))).toBe(false);
  });

  it("leaves archived presets out, and is false with only Rest left", () => {
    expect(allWorkoutsEmpty([...starters, preset(5, "Old", true)], new Map([[5, 3]]))).toBe(true);
    expect(allWorkoutsEmpty([preset(4, "Rest")], new Map())).toBe(false);
  });
});
