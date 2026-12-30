import { describe, expect, it } from "@jest/globals";
import { scrollMoved, sheetFollows } from "../sheetDrag";

describe("sheetFollows", () => {
  it("pulls the sheet from the top bar even while the list is scrolled down", () => {
    expect(sheetFollows({ fromList: false, scrollY: 0, innerY: 2226 })).toBe(true);
    expect(sheetFollows({ fromList: false, scrollY: 300, innerY: 0 })).toBe(true);
  });

  it("scrolls a list back to the top first when the drag starts on it", () => {
    expect(sheetFollows({ fromList: true, scrollY: 0, innerY: 2226 })).toBe(false);
    expect(sheetFollows({ fromList: true, scrollY: 300, innerY: 0 })).toBe(false);
    expect(sheetFollows({ fromList: true, scrollY: 0, innerY: 0.4 })).toBe(true);
  });
});

describe("scrollMoved", () => {
  it("tells when the sheet's content moved, so a coach mark over it hides", () => {
    expect(scrollMoved(0, 40)).toBe(true);
    expect(scrollMoved(120, 80)).toBe(true);
  });

  it("ignores an event that didn't move it, and float rounding", () => {
    expect(scrollMoved(0, 0)).toBe(false);
    expect(scrollMoved(80, 80.4)).toBe(false);
  });
});
