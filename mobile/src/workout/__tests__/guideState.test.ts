import { describe, expect, it } from "@jest/globals";
import { guideState } from "../guideState";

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
