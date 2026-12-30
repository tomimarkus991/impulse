import { describe, expect, it, jest } from "@jest/globals";
import { claimHintSlot, hintSlotHolder, releaseHintSlot, subscribeHintSlot } from "../hintSlot";

describe("hintSlot", () => {
  it("has one holder at a time", () => {
    expect(hintSlotHolder()).toBeNull();
    expect(claimHintSlot("rest")).toBe(true);
    expect(claimHintSlot("reserve")).toBe(false);
    expect(hintSlotHolder()).toBe("rest");
    releaseHintSlot("rest");
  });

  it("lets the holder claim again", () => {
    expect(claimHintSlot("rest")).toBe(true);
    expect(claimHintSlot("rest")).toBe(true);
    expect(hintSlotHolder()).toBe("rest");
    releaseHintSlot("rest");
  });

  it("frees only for the holder, and tells listeners", () => {
    const heard = jest.fn();
    const off = subscribeHintSlot(heard);
    claimHintSlot("rest");
    releaseHintSlot("reserve");
    expect(hintSlotHolder()).toBe("rest");
    releaseHintSlot("rest");
    expect(hintSlotHolder()).toBeNull();
    expect(claimHintSlot("reserve")).toBe(true);
    // Claimed, released, claimed: the wrong id's release changed nothing
    expect(heard).toHaveBeenCalledTimes(3);
    off();
    releaseHintSlot("reserve");
  });
});
