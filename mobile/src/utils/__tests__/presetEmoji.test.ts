import { describe, expect, it } from "@jest/globals";
import { emojiOnOwnLine, lastEmoji, withEmoji } from "../presetEmoji";

const FLAG = "🇪🇪";
const SKIN_TONE = "👍🏽";
const FAMILY = "👨‍👩‍👧";
const HEART = "❤️";

// Node has Intl.Segmenter; Hermes may not, so both paths are checked
const paths = [
  ["Intl.Segmenter", undefined],
  ["regex", null],
] as const;

describe.each(paths)("lastEmoji (%s)", (_name, segmenter) => {
  const last = (text: string) => (segmenter === null ? lastEmoji(text, null) : lastEmoji(text));

  it("rejects plain letters and digits", () => {
    expect(last("abc")).toBeNull();
    expect(last("Legs 2")).toBeNull();
    expect(last("")).toBeNull();
  });

  it("keeps a flag, a skin tone and a ZWJ family whole", () => {
    expect(last(FLAG)).toBe(FLAG);
    expect(last(SKIN_TONE)).toBe(SKIN_TONE);
    expect(last(FAMILY)).toBe(FAMILY);
    expect(last(HEART)).toBe(HEART);
  });

  it("replaces the first emoji when a second is typed", () => {
    expect(last("🦵💪")).toBe("💪");
    expect(last(`${FAMILY}${FLAG}`)).toBe(FLAG);
  });

  it("drops text typed around the emoji", () => {
    expect(last("a🦵b")).toBe("🦵");
  });
});

describe("emojiOnOwnLine", () => {
  it("keeps short names inline", () => {
    expect(emojiOnOwnLine("Legs")).toBe(false);
    expect(emojiOnOwnLine("Upper body day")).toBe(false);
  });

  it("puts long names under the emoji", () => {
    expect(emojiOnOwnLine("Upper body strength")).toBe(true);
  });
});

describe("withEmoji", () => {
  it("puts the emoji in front of the name", () => {
    expect(withEmoji("Legs", "🦵")).toBe("🦵 Legs");
  });

  it("leaves the name alone without one", () => {
    expect(withEmoji("Legs", null)).toBe("Legs");
  });
});
