import { describe, expect, it } from "@jest/globals";
import {
  EMPTY_TAGS,
  parseSetTags,
  serializeSetTags,
  tagLabels,
  toggleTag,
  withStyle,
} from "../setTags";

describe("parseSetTags", () => {
  it("reads tags and the pain area", () => {
    expect(parseSetTags('["hard","pain:elbow"]')).toEqual({
      tags: ["hard", "pain"],
      painArea: "elbow",
    });
  });

  it("returns no tags for empty, null or malformed values", () => {
    expect(parseSetTags("[]")).toEqual(EMPTY_TAGS);
    expect(parseSetTags(null)).toEqual(EMPTY_TAGS);
    expect(parseSetTags("not json")).toEqual(EMPTY_TAGS);
    expect(parseSetTags('{"a":1}')).toEqual(EMPTY_TAGS);
  });

  it("drops unknown tags, unknown areas and duplicates", () => {
    expect(parseSetTags('["failed","sleepy","pain:knee","failed",3]')).toEqual({
      tags: ["pain", "failed"],
      painArea: null,
    });
  });
});

describe("serializeSetTags", () => {
  it("round-trips through parse", () => {
    const value = { tags: ["easy", "pain", "badForm"] as const, painArea: "neck" as const };
    const raw = serializeSetTags({ tags: [...value.tags], painArea: value.painArea });
    expect(raw).toBe('["easy","pain:neck","badForm"]');
    expect(parseSetTags(raw)).toEqual({ tags: [...value.tags], painArea: "neck" });
  });

  it("drops a pain area when Pain is off", () => {
    expect(serializeSetTags({ tags: ["hard"], painArea: "wrist" })).toBe('["hard"]');
  });
});

describe("toggleTag", () => {
  it("allows several tags at once, kept in display order", () => {
    const a = toggleTag(EMPTY_TAGS, "failed");
    const b = toggleTag(a, "easy");
    const c = toggleTag(b, "hard");
    expect(c.tags).toEqual(["easy", "hard", "failed"]);
  });

  it("forgets the pain area when Pain is turned off", () => {
    const on = { tags: ["pain" as const], painArea: "shoulder" as const };
    expect(toggleTag(on, "pain")).toEqual(EMPTY_TAGS);
  });
});

describe("tagLabels", () => {
  it("puts the pain area right after Pain", () => {
    expect(tagLabels({ tags: ["hard", "pain"], painArea: "elbow" }).map(l => l.text)).toEqual([
      "Hard",
      "Pain",
      "elbow",
    ]);
  });
});

describe("style tags", () => {
  it("round-trip next to how it felt, in TAGS order", () => {
    const tags = parseSetTags('["explosive","hard","pain:elbow"]');
    expect(tags).toEqual({ tags: ["hard", "pain", "explosive"], painArea: "elbow" });
    expect(serializeSetTags(tags)).toBe('["hard","pain:elbow","explosive"]');
  });

  it("withStyle swaps only the style tags", () => {
    const current = parseSetTags('["hard","explosive","pain:wrist"]');
    expect(withStyle(current, ["slowEccentric", "paused"])).toEqual({
      tags: ["hard", "pain", "slowEccentric", "paused"],
      painArea: "wrist",
    });
    expect(withStyle(current, [])).toEqual({ tags: ["hard", "pain"], painArea: "wrist" });
  });
});
