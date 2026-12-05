import { describe, expect, it } from "@jest/globals";
import {
  EMPTY_TAGS,
  isPainLit,
  painSpotLabel,
  parseSetTags,
  serializeSetTags,
  tagLabels,
  tagsOnConfirm,
  toggleTag,
  togglePainSpot,
  withStyle,
  type PainSpot,
  type SetTags,
} from "../setTags";

const leftTrap: PainSpot = { kind: "muscle", part: "traps", side: "left" };
const rightTrap: PainSpot = { kind: "muscle", part: "traps", side: "right" };
const traps: PainSpot = { kind: "muscle", part: "traps", side: null };
const rightElbow: PainSpot = { kind: "joint", part: "elbow", side: "right" };
const neck: PainSpot = { kind: "joint", part: "trapezius_neck", side: null };

const painWith = (...pain: PainSpot[]): SetTags => ({ tags: ["pain"], pain });

describe("parseSetTags", () => {
  it("reads tags and every pain spot", () => {
    expect(parseSetTags('["hard","pain:muscle:traps:left","pain:joint:elbow:right"]')).toEqual({
      tags: ["hard", "pain"],
      pain: [leftTrap, rightElbow],
    });
  });

  it("reads a spot with no side", () => {
    expect(parseSetTags('["pain:joint:trapezius_neck"]')).toEqual(painWith(neck));
  });

  it("reads the old one-area pain tags as joints with no side", () => {
    expect(parseSetTags('["pain:neck"]')).toEqual(painWith(neck));
    expect(parseSetTags('["pain:lowerBack"]').pain).toEqual([
      { kind: "joint", part: "lower_back", side: null },
    ]);
    expect(parseSetTags('["pain:elbow"]').pain).toEqual([
      { kind: "joint", part: "elbow", side: null },
    ]);
    // "Other" never said where
    expect(parseSetTags('["pain:other"]')).toEqual(painWith());
  });

  it("returns no tags for empty, null or malformed values", () => {
    expect(parseSetTags("[]")).toEqual(EMPTY_TAGS);
    expect(parseSetTags(null)).toEqual(EMPTY_TAGS);
    expect(parseSetTags("not json")).toEqual(EMPTY_TAGS);
    expect(parseSetTags('{"a":1}')).toEqual(EMPTY_TAGS);
  });

  it("drops unknown tags, unknown spots and duplicates", () => {
    expect(
      parseSetTags(
        '["failed","sleepy","pain:muscle:tail:left","pain:joint:elbow:up","pain:knee","failed",3,"pain:muscle:traps:left","pain:muscle:traps:left"]'
      )
    ).toEqual({
      tags: ["pain", "failed"],
      pain: [{ kind: "joint", part: "knee", side: null }, leftTrap],
    });
  });
});

describe("serializeSetTags", () => {
  it("round-trips through parse, one entry per spot in Pain's place", () => {
    const tags: SetTags = { tags: ["easy", "pain", "badForm"], pain: [leftTrap, neck] };
    const raw = serializeSetTags(tags);
    expect(raw).toBe('["easy","pain:muscle:traps:left","pain:joint:trapezius_neck","badForm"]');
    expect(parseSetTags(raw)).toEqual(tags);
  });

  it("writes plain pain with no spots", () => {
    expect(serializeSetTags(painWith())).toBe('["pain"]');
  });

  it("drops the spots when Pain is off", () => {
    expect(serializeSetTags({ tags: ["hard"], pain: [rightElbow] })).toBe('["hard"]');
  });
});

describe("toggleTag", () => {
  it("allows several tags at once, kept in display order", () => {
    const a = toggleTag(EMPTY_TAGS, "failed");
    const b = toggleTag(a, "easy");
    const c = toggleTag(b, "hard");
    expect(c.tags).toEqual(["easy", "hard", "failed"]);
  });

  it("forgets the spots when Pain is turned off", () => {
    expect(toggleTag(painWith(leftTrap, rightElbow), "pain")).toEqual(EMPTY_TAGS);
  });
});

describe("togglePainSpot", () => {
  it("adds and removes one side", () => {
    const on = togglePainSpot(painWith(), leftTrap);
    expect(on.pain).toEqual([leftTrap]);
    expect(togglePainSpot(on, leftTrap).pain).toEqual([]);
  });

  it("keeps both sides apart", () => {
    expect(togglePainSpot(painWith(leftTrap), rightTrap).pain).toEqual([leftTrap, rightTrap]);
  });

  it("a part with no side removes every side of it, or adds itself", () => {
    expect(togglePainSpot(painWith(leftTrap, rightElbow), traps).pain).toEqual([rightElbow]);
    expect(togglePainSpot(painWith(rightElbow), traps).pain).toEqual([rightElbow, traps]);
  });

  it("turning one side off a part with no side leaves the other side", () => {
    expect(togglePainSpot(painWith(traps), leftTrap).pain).toEqual([rightTrap]);
  });

  it("a muscle and a joint with the same name stay apart", () => {
    const back: PainSpot = { kind: "muscle", part: "lower_back", side: null };
    const joint: PainSpot = { kind: "joint", part: "lower_back", side: null };
    expect(togglePainSpot(painWith(back), joint).pain).toEqual([back, joint]);
  });
});

describe("isPainLit", () => {
  it("lights a side when it or the whole part hurts", () => {
    expect(isPainLit([leftTrap], leftTrap)).toBe(true);
    expect(isPainLit([leftTrap], rightTrap)).toBe(false);
    expect(isPainLit([traps], rightTrap)).toBe(true);
  });

  it("lights a part with no side when any side of it hurts", () => {
    expect(isPainLit([rightTrap], traps)).toBe(true);
    expect(isPainLit([rightElbow], traps)).toBe(false);
  });
});

describe("labels", () => {
  it("names a spot with its side", () => {
    expect(painSpotLabel(leftTrap)).toBe("left traps");
    expect(painSpotLabel(neck)).toBe("trapezius / neck");
  });

  it("puts each spot right after Pain", () => {
    expect(
      tagLabels({ tags: ["hard", "pain"], pain: [leftTrap, rightElbow] }).map(l => l.text)
    ).toEqual(["Hard", "Pain", "left traps", "right elbow"]);
  });
});

describe("style tags", () => {
  it("round-trip next to how it felt, in TAGS order", () => {
    const tags = parseSetTags('["explosive","hard","pain:joint:elbow:left"]');
    const elbow: PainSpot = { kind: "joint", part: "elbow", side: "left" };
    expect(tags).toEqual({ tags: ["hard", "pain", "explosive"], pain: [elbow] });
    expect(serializeSetTags(tags)).toBe('["hard","pain:joint:elbow:left","explosive"]');
  });

  it("withStyle swaps only the style tags", () => {
    const current = parseSetTags('["hard","explosive","pain:wrist"]');
    const wrist: PainSpot = { kind: "joint", part: "wrist", side: null };
    expect(withStyle(current, ["slowEccentric", "paused"])).toEqual({
      tags: ["hard", "pain", "slowEccentric", "paused"],
      pain: [wrist],
    });
    expect(withStyle(current, [])).toEqual({ tags: ["hard", "pain"], pain: [wrist] });
  });
});

describe("tagsOnConfirm", () => {
  it("logs the tags picked before ✓", () => {
    expect(tagsOnConfirm('["hard","pain:muscle:traps:left","explosive"]', undefined)).toBe(
      '["hard","pain:muscle:traps:left","explosive"]'
    );
  });

  it("takes the editor's style chips over the picked ones", () => {
    expect(tagsOnConfirm('["hard","explosive"]', ["paused"])).toBe('["hard","paused"]');
    expect(tagsOnConfirm('["hard","explosive"]', [])).toBe('["hard"]');
  });

  it("is only the style chips when nothing was picked", () => {
    expect(tagsOnConfirm(undefined, ["kipping"])).toBe('["kipping"]');
    expect(tagsOnConfirm(undefined, undefined)).toBe("[]");
  });
});
