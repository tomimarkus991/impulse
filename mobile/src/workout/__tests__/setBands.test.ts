import { describe, expect, it } from "@jest/globals";
import { bandsFor, formatBands, parseSetBands, setBandsText } from "../setBands";

describe("parseSetBands", () => {
  it("reads each set's band ids", () => {
    expect(parseSetBands('[["g"],["r","g"],[]]')).toEqual([["g"], ["r", "g"], []]);
  });

  it("is null for nothing planned or anything unreadable", () => {
    expect(parseSetBands(null)).toBeNull();
    expect(parseSetBands("[]")).toBeNull();
    expect(parseSetBands("nope")).toBeNull();
    expect(parseSetBands('{"a":1}')).toBeNull();
  });

  it("drops what isn't an id", () => {
    expect(parseSetBands('[["g",3],"x"]')).toEqual([["g"], []]);
  });
});

describe("bandsFor", () => {
  it("repeats one entry for every set", () => {
    expect(bandsFor('[["g"]]', 3)).toEqual([["g"], ["g"], ["g"]]);
  });

  it("gives each set its own, extra sets repeating the last", () => {
    expect(bandsFor('[["g"],["r"]]', 3)).toEqual([["g"], ["r"], ["r"]]);
  });

  it("is null when the routine plans no bands", () => {
    expect(bandsFor(null, 3)).toBeNull();
  });
});

describe("setBandsText", () => {
  it("keeps one entry when every set is the same", () => {
    expect(setBandsText([["g"], ["g"]])).toBe('[["g"]]');
  });

  it("keeps each set when they differ, a set without bands included", () => {
    expect(setBandsText([["g"], ["r"], []])).toBe('[["g"],["r"],[]]');
  });

  it("is null when no set has a band", () => {
    expect(setBandsText([[], []])).toBeNull();
    expect(setBandsText([])).toBeNull();
  });

  it("ignores the order bands were tapped in", () => {
    expect(
      setBandsText([
        ["g", "r"],
        ["r", "g"],
      ])
    ).toBe('[["g","r"]]');
  });
});

describe("formatBands", () => {
  const names = new Map([
    ["g", "Green band"],
    ["r", "Red band"],
  ]);

  it("names the bands every set uses", () => {
    expect(formatBands('[["g"]]', names)).toBe("Green band");
    expect(formatBands('[["g","r"]]', names)).toBe("Green band + Red band");
  });

  it("lists each set's when they differ, none for a set without bands", () => {
    expect(formatBands('[["g"],["r"],[]]', names)).toBe("Green band, Red band, none");
  });

  it("collapses runs of the same sets into ×n", () => {
    expect(formatBands('[["g"],["g"],[]]', names)).toBe("Green band ×2, none");
    expect(formatBands('[["g","r"],["g","r"],["g"]]', names)).toBe(
      "Green band + Red band ×2, Green band"
    );
  });

  it("is null with no bands, and skips deleted ones", () => {
    expect(formatBands(null, names)).toBeNull();
    expect(formatBands('[["gone"]]', names)).toBeNull();
  });
});
