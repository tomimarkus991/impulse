import { describe, expect, it } from "@jest/globals";
import { decryptFrame, GLYPHS } from "../decrypt";

const first = () => 0;

describe("decryptFrame", () => {
  it("scrambles every letter at the start but keeps spaces", () => {
    const f = decryptFrame("Go up", 0, first);
    expect(f.map(s => s.glyph)).toEqual([GLYPHS[0], GLYPHS[0], null, GLYPHS[0], GLYPHS[0]]);
    expect(f.map(s => s.char).join("")).toBe("Go up");
  });

  it("lands letters left to right as progress grows", () => {
    const f = decryptFrame("abcd", 0.5, first);
    expect(f.map(s => s.glyph)).toEqual([null, null, GLYPHS[0], GLYPHS[0]]);
  });

  it("shows the plain text once done, and past the end", () => {
    expect(decryptFrame("abc", 1, first).every(s => s.glyph === null)).toBe(true);
    expect(decryptFrame("abc", 3, first).every(s => s.glyph === null)).toBe(true);
  });

  it("never picks past the glyph list", () => {
    expect(decryptFrame("a", 0, () => 0.999999)[0].glyph).toBe(GLYPHS[GLYPHS.length - 1]);
  });
});
