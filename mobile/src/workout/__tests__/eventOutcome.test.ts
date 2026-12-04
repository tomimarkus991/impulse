import { describe, expect, it } from "@jest/globals";
import { isMissed, isOutcome, outcomeTag, outcomeText } from "../eventOutcome";

describe("isMissed", () => {
  it("strikes a skipped or sick training day", () => {
    expect(isMissed("cancelled", false)).toBe(true);
    expect(isMissed("sick", false)).toBe(true);
  });

  it("strikes a rest day you trained on, not one you were sick on", () => {
    expect(isMissed("didnt_rest", true)).toBe(true);
    expect(isMissed("sick", true)).toBe(false);
    expect(isMissed("rested", true)).toBe(false);
  });

  it("leaves finished and planned days alone", () => {
    expect(isMissed("finished", false)).toBe(false);
    expect(isMissed(undefined, false)).toBe(false);
  });
});

describe("outcomeTag", () => {
  it("names sick days and rest days you trained on", () => {
    expect(outcomeTag("sick")).toBe("sick");
    expect(outcomeTag("didnt_rest")).toBe("trained");
    expect(outcomeTag("cancelled")).toBeNull();
    expect(outcomeTag("rested")).toBeNull();
  });
});

describe("outcomeText", () => {
  it("adds the note when there is one", () => {
    expect(outcomeText("cancelled", "knee pain")).toBe("Didn't train · knee pain");
    expect(outcomeText("didnt_rest", "  ")).toBe("Didn't rest");
    expect(outcomeText("rested", null)).toBe("Rested");
  });
});

describe("isOutcome", () => {
  it("knows outcome statuses from session ones", () => {
    expect(isOutcome("sick")).toBe(true);
    expect(isOutcome("finished")).toBe(false);
    expect(isOutcome(undefined)).toBe(false);
  });
});
