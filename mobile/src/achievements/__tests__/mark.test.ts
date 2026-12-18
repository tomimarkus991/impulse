import { describe, expect, it } from "@jest/globals";
import { glyphOf, numberLine } from "../mark";

describe("mark", () => {
  it("draws an exercise by its pattern, and an unknown pattern as the dumbbell", () => {
    expect(glyphOf("vertical_pull")).toBe("vertical_pull");
    expect(glyphOf("other")).toBe("arms");
    expect(glyphOf(undefined)).toBe("arms");
  });
  it("writes a track's number", () => {
    expect(numberLine("load", 20)).toBe("+20 kg");
    expect(numberLine("reps", 25)).toBe("25");
    expect(numberLine("hold", 30)).toBe("30 s");
  });
});
