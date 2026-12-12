import { describe, expect, it } from "@jest/globals";
import { isMissed, isOutcome, outcomeIcon, outcomeTag, outcomeText } from "../eventOutcome";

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
  it("names rest days you trained on; sick shows an icon instead", () => {
    expect(outcomeTag("sick")).toBeNull();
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

describe("injured", () => {
  it("strikes an injured training day but not an injured rest day", () => {
    expect(isMissed("injured", false)).toBe(true);
    expect(isMissed("injured", true)).toBe(false);
  });
  it("is an outcome with its own text", () => {
    expect(isOutcome("injured")).toBe(true);
    expect(outcomeText("injured", "elbow")).toBe("Injured · elbow");
  });
});

describe("outcomeIcon", () => {
  it("gives sick and injured an icon, and nothing else", () => {
    expect(outcomeIcon("sick")).toBe("thermometer");
    expect(outcomeIcon("injured")).toBe("bandage");
    expect(outcomeIcon("cancelled")).toBeNull();
    expect(outcomeIcon(undefined)).toBeNull();
  });
});
