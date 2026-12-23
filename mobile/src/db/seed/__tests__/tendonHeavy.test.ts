import { describe, expect, it } from "@jest/globals";
import library from "../exercises.json";
import { isTendonHeavy } from "../library";

const STRAIGHT_ARM_RAISE = "fd05f807-02b7-4d1b-aa6e-052b4e931800";
const WRIST_CURL = "63a935a3-7b54-430b-90e1-ba6b3f61b16f";
const SQUAT = "3bfe5efd-84f9-48f9-92b4-b3b72a442804";

describe("isTendonHeavy", () => {
  it("is true for straight arm and wrist work", () => {
    expect(isTendonHeavy(STRAIGHT_ARM_RAISE)).toBe(true);
    expect(isTendonHeavy(WRIST_CURL)).toBe(true);
  });
  it("is false for a squat and an unknown id", () => {
    expect(isTendonHeavy(SQUAT)).toBe(false);
    expect(isTendonHeavy("not-a-library-id")).toBe(false);
  });
  it("flags the 21 entries of spec 30 and the 7 of the 2026-12-23 research", () => {
    const flagged = (library as { tendonHeavy?: boolean }[]).filter(e => e.tendonHeavy);
    expect(flagged).toHaveLength(28);
  });
});
