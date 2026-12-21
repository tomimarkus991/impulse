import { describe, expect, it } from "@jest/globals";
import {
  formatLoad,
  formatSet,
  formatSetParts,
  readoutSet,
  splitLeadingReps,
  splitSideReps,
  splitSideTime,
} from "../formatSet";
import type { SegmentDraft } from "../types";

const seg = (s: Partial<SegmentDraft>): SegmentDraft => ({
  kind: "full",
  side: "both",
  reps: null,
  seconds: null,
  loadKg: null,
  bands: [],
  ...s,
});
const names = new Map([["b1", "Gornation heavy"]]);

describe("formatSet", () => {
  it("shows a long hold in minutes", () => {
    expect(formatSet([seg({ seconds: 300 })], "time", "bodyweight", names)).toBe("5 min");
    expect(formatSet([seg({ seconds: 40 })], "time", "bodyweight", names)).toBe("40 s");
  });
  it("shows reps and added load", () => {
    expect(formatSet([seg({ reps: 8, loadKg: 14 })], "reps", "bodyweight", names)).toBe(
      "8 · +14 kg"
    );
  });
  it("shows held load without a plus", () => {
    expect(formatSet([seg({ reps: 10, loadKg: 12 })], "reps", "external", names)).toBe(
      "10 · 12 kg"
    );
  });
  it("shows bands with wraps", () => {
    expect(
      formatSet(
        [seg({ reps: 12, bands: [{ equipmentId: "b1", wraps: 2 }] })],
        "reps",
        "bodyweight",
        names
      )
    ).toBe("12 · Gornation heavy ×2");
    expect(
      formatSet(
        [seg({ reps: 5, bands: [{ equipmentId: "b1", wraps: 1 }] })],
        "reps",
        "bodyweight",
        names
      )
    ).toBe("5 · Gornation heavy");
  });
  it("shows sides when the load is the same", () => {
    expect(
      formatSet(
        [seg({ reps: 5, side: "left" }), seg({ reps: 5, side: "right" })],
        "reps",
        "bodyweight",
        names
      )
    ).toBe("5L 5R");
  });
  it("shows differing side loads after the sides", () => {
    const l = (loadKg: number | null, side: "left" | "right", bands: SegmentDraft["bands"] = []) =>
      seg({ reps: 5, side, loadKg, bands });
    expect(formatSet([l(10, "left"), l(12, "right")], "reps", "external", names)).toBe(
      "5L 5R · 10/12 kg"
    );
    expect(formatSet([l(10, "left"), l(12, "right")], "reps", "bodyweight", names)).toBe(
      "5L 5R · +10/12 kg"
    );
    expect(
      formatSet(
        [l(null, "left", [{ equipmentId: "b1", wraps: 1 }]), l(null, "right")],
        "reps",
        "bodyweight",
        names
      )
    ).toBe("5L 5R · Gornation heavy / —");
  });
  it("shows per-segment load when it differs", () => {
    expect(
      formatSet(
        [seg({ reps: 9 }), seg({ reps: 3, bands: [{ equipmentId: "b1", wraps: 1 }] })],
        "reps",
        "bodyweight",
        names
      )
    ).toBe("9 + 3 (Gornation heavy)");
  });
  it("marks partials and negatives, and formats time and duration", () => {
    expect(
      formatSet([seg({ reps: 6 }), seg({ reps: 3, kind: "partial" })], "reps", "bodyweight", names)
    ).toBe("6 + 3 partial");
    expect(formatSet([seg({ reps: 2, kind: "negative" })], "reps", "bodyweight", names)).toBe(
      "2 negative"
    );
    expect(
      formatSet([seg({ reps: 2, seconds: 5, kind: "negative" })], "reps", "bodyweight", names)
    ).toBe("2 × 5 s negative");
    expect(formatSet([seg({ seconds: 20 })], "time", "bodyweight", names)).toBe("20 s");
    expect(formatSet([seg({ seconds: 1800 })], "duration", "bodyweight", names)).toBe("30 min");
  });
  it("names unknown bands generically", () => {
    expect(
      formatSet(
        [seg({ reps: 4, bands: [{ equipmentId: "zz", wraps: 1 }] })],
        "reps",
        "bodyweight",
        names
      )
    ).toBe("4 · band");
  });
});

describe("formatSet for a warm-up timer set", () => {
  it("a seconds-only set of a reps exercise shows its seconds", () => {
    expect(formatSet([seg({ seconds: 45 })], "reps", "bodyweight", new Map())).toContain("45 s");
  });
});

describe("formatLoad", () => {
  it("joins added load and bands with a dot", () => {
    expect(
      formatLoad({ loadKg: 20, bands: [{ equipmentId: "b1", wraps: 2 }] }, "bodyweight", names)
    ).toBe("+20 kg · Gornation heavy ×2");
    expect(formatLoad({ loadKg: 12, bands: [] }, "external", names)).toBe("12 kg");
  });
  it("names an empty load", () => {
    expect(formatLoad({ loadKg: null, bands: [] }, "bodyweight", names)).toBe("Bodyweight");
    expect(formatLoad({ loadKg: null, bands: [] }, "external", names)).toBe("No weight");
  });
});

describe("splitLeadingReps", () => {
  it("splits after a plain leading count", () => {
    expect(splitLeadingReps("8")).toEqual({ count: "8", rest: "" });
    expect(splitLeadingReps("12 · Gornation heavy ×2")).toEqual({
      count: "12",
      rest: " · Gornation heavy ×2",
    });
    expect(splitLeadingReps("6 + 3 partial")).toEqual({ count: "6", rest: " + 3 partial" });
  });

  it("leaves other shapes alone", () => {
    expect(splitLeadingReps("5L 5R")).toBeNull();
    expect(splitLeadingReps("2 × 5 s negative")).toBeNull();
    expect(splitLeadingReps("—")).toBeNull();
  });
});

describe("formatSet for a distance", () => {
  it("shows the run's km, time, speed and heart rate", () => {
    const run = {
      kind: "full" as const,
      side: "both" as const,
      reps: null,
      seconds: 1570,
      loadKg: null,
      bands: [],
      distanceM: 5200,
      avgHr: 148,
    };
    expect(formatSet([run], "distance", "bodyweight", new Map())).toBe(
      "5.2 km · 26:10 · 11.9 km/h · 148 bpm"
    );
  });
});

describe("formatSetParts", () => {
  it("splits one shared load off the values", () => {
    expect(
      formatSetParts(
        [seg({ reps: 5, loadKg: 60 }), seg({ kind: "negative", reps: 1, seconds: 4, loadKg: 60 })],
        "reps",
        "bodyweight",
        names
      )
    ).toEqual({ what: "5 + 1 × 4 s negative", load: "+60 kg" });
  });
  it("has no load for a bodyweight set", () => {
    expect(formatSetParts([seg({ reps: 7 })], "reps", "bodyweight", names)).toEqual({
      what: "7",
      load: "",
    });
  });
  it("splits per-side loads off", () => {
    expect(
      formatSetParts(
        [seg({ reps: 5, side: "left", loadKg: 10 }), seg({ reps: 5, side: "right", loadKg: 12 })],
        "reps",
        "bodyweight",
        names
      )
    ).toEqual({ what: "5L 5R", load: "+10/12 kg" });
  });
  it("keeps differing loads inside the values", () => {
    expect(
      formatSetParts([seg({ reps: 9, loadKg: 10 }), seg({ reps: 3 })], "reps", "bodyweight", names)
    ).toEqual({ what: "9 (+10 kg) + 3", load: "" });
  });
});

describe("readoutSet", () => {
  it("names plain reps and keeps the load", () => {
    expect(readoutSet([seg({ reps: 10, loadKg: 6 })], "reps", "bodyweight", names)).toBe(
      "10 reps · +6 kg"
    );
    expect(readoutSet([seg({ reps: 1 })], "reps", "bodyweight", names)).toBe("1 rep");
    expect(readoutSet([seg({ reps: 8, loadKg: 7 })], "reps", "external", names)).toBe(
      "8 reps · 7 kg"
    );
  });
  it("leaves anything more than a count as History writes it", () => {
    expect(readoutSet([seg({ seconds: 40 })], "time", "bodyweight", names)).toBe("40 s");
    expect(
      readoutSet(
        [seg({ reps: 5, side: "left" }), seg({ reps: 5, side: "right" })],
        "reps",
        "bodyweight",
        names
      )
    ).toBe("5L 5R");
  });
});

describe("per-side timed sets", () => {
  const sides = (l: number, r: number) => [
    seg({ seconds: l, side: "left" }),
    seg({ seconds: r, side: "right" }),
  ];
  it("says each side when both sides match", () => {
    expect(formatSet(sides(30, 30), "time", "bodyweight", names)).toBe("30 s each side");
    expect(formatSet(sides(120, 120), "time", "bodyweight", names)).toBe("2 min each side");
    // A warm-up timer set of a reps exercise
    expect(formatSet(sides(30, 30), "reps", "bodyweight", names)).toBe("30 s each side");
  });
  it("puts the side first when the sides differ", () => {
    expect(formatSet(sides(30, 45), "time", "bodyweight", names)).toBe("L 30 s · R 45 s");
    expect(
      formatSet(
        [
          seg({ seconds: 30, side: "left", loadKg: 10 }),
          seg({ seconds: 30, side: "right", loadKg: 12 }),
        ],
        "time",
        "external",
        names
      )
    ).toBe("30 s each side · 10/12 kg");
  });
  it("keeps reps sets as they are", () => {
    expect(
      formatSet(
        [seg({ reps: 5, side: "left" }), seg({ reps: 5, side: "right" })],
        "reps",
        "bodyweight",
        names
      )
    ).toBe("5L 5R");
  });
});

describe("splitSideTime", () => {
  it("splits each side's words from the time", () => {
    expect(splitSideTime("2 min each side · 10 kg")).toEqual([
      { text: "2 min", dim: false },
      { text: " each side", dim: true },
      { text: " · 10 kg", dim: false },
    ]);
    expect(splitSideTime("L 30 s · R 45 s")).toEqual([
      { text: "L ", dim: true },
      { text: "30 s", dim: false },
      { text: " · ", dim: false },
      { text: "R ", dim: true },
      { text: "45 s", dim: false },
      { text: "", dim: false },
    ]);
  });
  it("leaves anything else alone", () => {
    expect(splitSideTime("5L 5R")).toBeNull();
    expect(splitSideTime("40 s")).toBeNull();
  });
});

describe("splitSideReps", () => {
  it("splits a per-side set into its two counts", () => {
    expect(splitSideReps("15L 12R · 6.5 kg")).toEqual([
      { count: "15", side: "left", text: "15L" },
      { count: "12", side: "right", text: "12R" },
      " · 6.5 kg",
    ]);
    expect(splitSideReps("5R 5L")).toEqual([
      { count: "5", side: "right", text: "5R" },
      { count: "5", side: "left", text: "5L" },
      "",
    ]);
  });

  it("leaves anything else alone", () => {
    expect(splitSideReps("8 · 14 kg")).toBeNull();
    expect(splitSideReps("5L partial 5R")).toBeNull();
    expect(splitSideReps("—")).toBeNull();
  });

  it("matches what formatSet writes for a per-side set", () => {
    const text = formatSet(
      [seg({ side: "left", reps: 15, loadKg: 6.5 }), seg({ side: "right", reps: 12, loadKg: 6.5 })],
      "reps",
      "external",
      new Map()
    );
    expect(splitSideReps(text)?.[2]).toBe(" · 6.5 kg");
  });
});
