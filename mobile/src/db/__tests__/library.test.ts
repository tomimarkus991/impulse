import { describe, expect, it } from "@jest/globals";
import { isCalisthenics } from "../seed/library";
import seed from "../seed/exercises.json";

const id = (name: string) => seed.find(e => e.name === name)!.id;

describe("isCalisthenics", () => {
  it("marks bodyweight skills from the log, Gornation's lists and the ladders", () => {
    for (const name of [
      "Australian pull-up",
      "Planche",
      "Pistol squat",
      "Toes to bar",
      "Wall handstand",
    ])
      expect([name, isCalisthenics(id(name))]).toEqual([name, true]);
  });

  it("leaves out weighted gym versions and exercises made in the app", () => {
    for (const name of ["Hip thrust", "Barbell Squat", "Running", "Band row"])
      expect([name, isCalisthenics(id(name))]).toEqual([name, false]);
    expect(isCalisthenics("made-in-the-app")).toBe(false);
  });
});
