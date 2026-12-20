import { describe, expect, it } from "@jest/globals";
import type { PainEntry } from "../pain";
import {
  EMPTY_TAGS,
  hintedStyle,
  isPainLit,
  painSpotLabel,
  parseSetTags,
  serializeSetTags,
  tagLabels,
  tagsOnConfirm,
  toggleTag,
  togglePainSpot,
  withStyle,
  assistSide,
  styleTagsFor,
  withAssist,
  type SetTags,
} from "../setTags";

const leftTrap: PainEntry = { kind: "muscle", part: "traps", side: "left", score: 3 };
const rightTrap: PainEntry = { kind: "muscle", part: "traps", side: "right", score: 3 };
const traps: PainEntry = { kind: "muscle", part: "traps", side: null, score: 3 };
const rightElbow: PainEntry = { kind: "joint", part: "elbow", side: "right", score: 3 };
const neck: PainEntry = { kind: "joint", part: "trapezius_neck", side: null, score: 3 };

const painWith = (...pain: PainEntry[]): SetTags => ({ tags: ["pain"], pain });

describe("parseSetTags", () => {
  it("reads tag names and ignores spot strings", () => {
    expect(parseSetTags('["hard","pain:muscle:traps:left","pain"]')).toEqual({
      tags: ["hard", "pain"],
      pain: [],
    });
  });

  it("returns no tags for empty, null or malformed values", () => {
    expect(parseSetTags("[]")).toEqual(EMPTY_TAGS);
    expect(parseSetTags(null)).toEqual(EMPTY_TAGS);
    expect(parseSetTags("not json")).toEqual(EMPTY_TAGS);
    expect(parseSetTags('{"a":1}')).toEqual(EMPTY_TAGS);
  });

  it("drops unknown tags, spot strings and duplicates", () => {
    expect(
      parseSetTags(
        '["failed","sleepy","pain:muscle:tail:left","pain:knee","failed",3,"pain:muscle:traps:left"]'
      )
    ).toEqual({ tags: ["failed"], pain: [] });
  });
});

describe("serializeSetTags", () => {
  it("writes only the tag names; spots are stored as pain rows", () => {
    expect(serializeSetTags(painWith(leftTrap, rightElbow))).toBe('["pain"]');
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

  it("a new spot starts at 3 and splitting a whole part keeps its score", () => {
    const spot = { kind: "joint", part: "elbow", side: "left" } as const;
    expect(togglePainSpot(EMPTY_TAGS, spot).pain).toEqual([{ ...spot, score: 3 }]);
    const whole = painWith({ ...traps, score: 7 });
    expect(togglePainSpot(whole, { kind: "muscle", part: "traps", side: "left" }).pain).toEqual([
      { kind: "muscle", part: "traps", side: "right", score: 7 },
    ]);
  });

  it("a muscle and a joint with the same name stay apart", () => {
    const back: PainEntry = { kind: "muscle", part: "lower_back", side: null, score: 3 };
    const joint: PainEntry = { kind: "joint", part: "lower_back", side: null, score: 3 };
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
    ).toEqual(["Hard", "Pain", "left traps · 3", "right elbow · 3"]);
  });
});

describe("style tags", () => {
  it("round-trip next to how it felt, in TAGS order", () => {
    const tags = parseSetTags('["explosive","hard","pain"]');
    expect(tags).toEqual({ tags: ["hard", "pain", "explosive"], pain: [] });
    expect(serializeSetTags(tags)).toBe('["hard","pain","explosive"]');
  });

  it("withStyle swaps only the style tags", () => {
    const current = parseSetTags('["hard","explosive","pain"]');
    expect(withStyle(current, ["slowEccentric", "paused"])).toEqual({
      tags: ["hard", "pain", "slowEccentric", "paused"],
      pain: [],
    });
    expect(withStyle(current, [])).toEqual({ tags: ["hard", "pain"], pain: [] });
  });
});

describe("tagsOnConfirm", () => {
  it("logs the tags picked before ✓", () => {
    expect(tagsOnConfirm('["hard","pain","explosive"]', undefined)).toBe(
      '["hard","pain","explosive"]'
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

describe("hintedStyle", () => {
  it("explains the tag just picked while it's on", () => {
    expect(hintedStyle("paused", ["slow", "paused"])).toBe("paused");
  });
  it("falls back to the last one on, or nothing", () => {
    expect(hintedStyle("paused", ["hard", "slow"])).toBe("slow");
    expect(hintedStyle(null, ["hard"])).toBeNull();
  });
});

describe("Thick grip", () => {
  it("shows the chip on bar exercises: a loaded bar, or a bar in the name", () => {
    expect(styleTagsFor("Deadlift", [], { onBar: true })).toContain("thickGrip");
    expect(styleTagsFor("Reverse grip curl", [], { onBar: true })).toContain("thickGrip");
    expect(styleTagsFor("Bar triceps extension")).toContain("thickGrip");
    expect(styleTagsFor("Straight bar dip")).toContain("thickGrip");
    expect(styleTagsFor("Pull-up")).toContain("thickGrip");
    expect(styleTagsFor("Chin-up")).toContain("thickGrip");
  });

  it("leaves it off everything else", () => {
    expect(styleTagsFor("Push-up")).not.toContain("thickGrip");
    expect(styleTagsFor("Bicep curl")).not.toContain("thickGrip");
    expect(styleTagsFor("Barbarian squat")).not.toContain("thickGrip");
  });

  it("keeps the chip on any exercise whose set already has it, so it can be turned off", () => {
    expect(styleTagsFor("Push-up", ["thickGrip"])).toContain("thickGrip");
  });
});

describe("Used assistance", () => {
  it("shows the chip only on pistol variations and the dragon squat", () => {
    expect(styleTagsFor("Box pistol squat")).toContain("assisted");
    expect(styleTagsFor("Dragon squat")).toContain("assisted");
    expect(styleTagsFor("Pull-up")).not.toContain("assisted");
  });

  it("never gives the side variants a chip of their own", () => {
    const chips = styleTagsFor("Pistol squat");
    expect(chips).not.toContain("assistedLeft");
    expect(chips).not.toContain("assistedRight");
  });

  it("keeps the chip on any exercise whose set already has it, so it can be turned off", () => {
    expect(styleTagsFor("Pull-up", ["assistedRight"])).toContain("assisted");
  });

  it("swaps the side and keeps the other tags", () => {
    expect(withAssist(["hard", "assisted"], "right")).toEqual(["hard", "assistedRight"]);
    expect(withAssist(["assistedLeft", "paused"], null)).toEqual(["paused"]);
    expect(assistSide(["assistedRight"])).toBe("right");
    expect(assistSide(["assisted"])).toBe("both");
    expect(assistSide(["hard"])).toBeNull();
  });

  it("turns every side off from the chip, and on for both sides", () => {
    expect(toggleTag({ tags: ["assistedLeft"], pain: [] }, "assisted").tags).toEqual([]);
    expect(toggleTag(EMPTY_TAGS, "assisted").tags).toEqual(["assisted"]);
  });

  it("stores the side in the tag and labels it", () => {
    const stored = serializeSetTags({ tags: ["assistedRight"], pain: [] });
    expect(stored).toBe('["assistedRight"]');
    expect(tagLabels(parseSetTags(stored))[0].text).toBe("Used assistance (R)");
  });
});
