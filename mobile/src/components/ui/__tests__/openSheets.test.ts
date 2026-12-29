import { describe, expect, it, jest } from "@jest/globals";
import { openSheetCount, subscribeOpenSheets, trackOpenSheet } from "../openSheets";

describe("openSheets", () => {
  it("counts sheets while they are open", () => {
    expect(openSheetCount()).toBe(0);
    const closeFirst = trackOpenSheet();
    const closeSecond = trackOpenSheet();
    expect(openSheetCount()).toBe(2);
    closeFirst();
    expect(openSheetCount()).toBe(1);
    closeSecond();
    expect(openSheetCount()).toBe(0);
  });

  it("counts one sheet once, however often its close runs", () => {
    const close = trackOpenSheet();
    close();
    close();
    expect(openSheetCount()).toBe(0);
  });

  it("tells subscribers on every change", () => {
    const listener = jest.fn();
    const off = subscribeOpenSheets(listener);
    const close = trackOpenSheet();
    close();
    off();
    trackOpenSheet()();
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
