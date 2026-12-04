import { describe, expect, it } from "@jest/globals";
import { discardCopy } from "../discardCopy";

describe("discardCopy", () => {
  it("reads as a cancel when nothing is logged", () => {
    expect(discardCopy(0).action).toBe("Cancel workout");
    expect(discardCopy(0).hint).toMatch(/^Nothing logged yet/);
  });
  it("names how many sets are deleted", () => {
    expect(discardCopy(1).body).toMatch(/^The 1 set you logged is deleted/);
    expect(discardCopy(4).body).toMatch(/^The 4 sets you logged are deleted/);
  });
});
