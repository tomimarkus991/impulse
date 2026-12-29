import { describe, expect, it } from "@jest/globals";
import { fillHint, HINTS, PROGRESS_TOUR } from "../hints";

describe("hints", () => {
  it("gives every hint a title and a body", () => {
    for (const [id, text] of Object.entries(HINTS)) {
      expect([id, text.title.trim().length > 0]).toEqual([id, true]);
      expect([id, text.body.trim().length > 0]).toEqual([id, true]);
    }
  });

  it("gives every hint an icon", () => {
    for (const [id, text] of Object.entries(HINTS)) {
      expect([id, typeof text.icon]).toEqual([id, "string"]);
    }
  });

  it("keeps firstStart's copy for piece ④", () => {
    expect(HINTS.firstStart).toEqual({
      title: "Ready to go",
      body: "Start when you're set up. Tick each set as you finish it; swipe a set left to skip it.",
      icon: "barbell",
    });
  });

  it("tours balance, then next, then achievements", () => {
    expect(PROGRESS_TOUR).toEqual(["balance", "next", "achievements"]);
  });

  it("fills placeholders and leaves unknown ones", () => {
    expect(fillHint(HINTS.effort.title, { n: 9 })).toBe("We guessed 9");
    expect(fillHint(HINTS.reserve.title, { chip: "2 left" })).toBe("“2 left” = what you had left");
    expect(fillHint("{a} and {b}", { a: 1 })).toBe("1 and {b}");
  });
});
