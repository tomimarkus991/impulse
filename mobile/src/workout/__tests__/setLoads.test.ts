import { describe, expect, it } from "@jest/globals";
import { formatLoads, loadsFor, parseSetLoads, resizeLoads, setLoadsChanges } from "../setLoads";

describe("parseSetLoads", () => {
  it("reads a list of kg", () => {
    expect(parseSetLoads("[10,12.5,15]")).toEqual([10, 12.5, 15]);
  });

  it("is null for nothing, an empty list or junk", () => {
    expect(parseSetLoads(null)).toBeNull();
    expect(parseSetLoads("[]")).toBeNull();
    expect(parseSetLoads("nope")).toBeNull();
  });

  it("turns zero and non-numbers into no kg", () => {
    expect(parseSetLoads('[0,"x",5]')).toEqual([null, null, 5]);
  });
});

describe("resizeLoads", () => {
  it("repeats the last kg for added sets and drops removed ones", () => {
    expect(resizeLoads([10, 12.5], 4)).toEqual([10, 12.5, 12.5, 12.5]);
    expect(resizeLoads([10, 12.5, 15], 2)).toEqual([10, 12.5]);
  });

  it("keeps a set with no kg empty", () => {
    expect(resizeLoads([10, null, 15], 3)).toEqual([10, null, 15]);
    expect(resizeLoads([10, null], 3)).toEqual([10, null, null]);
  });
});

describe("loadsFor", () => {
  it("gives every set the one kg without a list", () => {
    expect(loadsFor(20, null, 3)).toEqual([20, 20, 20]);
  });

  it("gives each set its own kg from the list", () => {
    expect(loadsFor(10, "[10,12.5,15]", 3)).toEqual([10, 12.5, 15]);
  });
});

describe("setLoadsChanges", () => {
  it("saves a list when the sets differ", () => {
    expect(setLoadsChanges([10, 12.5, 15])).toEqual({ loadKg: 10, setLoadsKg: "[10,12.5,15]" });
  });

  it("saves one kg when every set is the same", () => {
    expect(setLoadsChanges([15, 15])).toEqual({ loadKg: 15, setLoadsKg: null });
  });
});

describe("formatLoads", () => {
  it("joins different kg with slashes", () => {
    expect(formatLoads(10, "[10,12.5,15]")).toBe("10/12.5/15");
  });

  it("shows the one kg, or nothing", () => {
    expect(formatLoads(20, null)).toBe("20");
    expect(formatLoads(null, null)).toBeNull();
  });
});
