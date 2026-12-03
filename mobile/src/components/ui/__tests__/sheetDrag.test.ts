import { describe, expect, it } from "@jest/globals";
import { sheetFollows } from "../sheetDrag";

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
