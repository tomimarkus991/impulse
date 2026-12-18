import { describe, expect, it } from "@jest/globals";
import {
  bestSet,
  easySetCount,
  FINISH_OPEN_SECTIONS,
  finishSections,
  formatVolume,
  opensProgress,
  setsLine,
  vsLastTime,
  workoutVolumeKg,
} from "../finishSummary";
import type { SegmentDraft, SetDraft } from "../types";

const seg = (over: Partial<SegmentDraft> = {}): SegmentDraft => ({
  kind: "full",
  side: "both",
  reps: null,
  seconds: null,
  loadKg: null,
  bands: [],
  ...over,
});
const set = (reps: number, loadKg: number | null = null, warmup = false): SetDraft => ({
  warmup,
  segments: [seg({ reps, loadKg })],
});

describe("bestSet", () => {
  it("prefers load, then reps, and ignores warm-ups", () => {
    expect(bestSet([set(10, 10), set(6, 20), set(8, 20), set(20, 40, true)], "reps")).toEqual({
      load: 20,
      amount: 8,
    });
  });

  it("counts the weaker side of a per-side set and only full blocks", () => {
    const perSide: SetDraft = {
      warmup: false,
      segments: [
        seg({ side: "left", reps: 6 }),
        seg({ side: "right", reps: 5 }),
        seg({ kind: "partial", side: "right", reps: 4 }),
      ],
    };
    expect(bestSet([perSide], "reps")).toEqual({ load: 0, amount: 5 });
  });

  it("is null without work sets", () => {
    expect(bestSet([set(5, null, true)], "reps")).toBeNull();
  });
});

describe("vsLastTime", () => {
  it("reports more reps at the same load", () => {
    expect(vsLastTime([set(8, 14), set(8, 14)], [set(7, 14)], "reps")).toEqual({
      type: "up",
      label: "+1 rep",
    });
  });

  it("adds up the reps gained on every set, set 1 against set 1", () => {
    expect(vsLastTime([set(11), set(10)], [set(10), set(6)], "reps")).toEqual({
      type: "up",
      label: "+5 reps",
    });
    expect(vsLastTime([set(9), set(5)], [set(10), set(6)], "reps")).toEqual({
      type: "down",
      label: "−2 reps",
    });
  });

  it("reports a load change before reps", () => {
    expect(vsLastTime([set(6, 16)], [set(8, 14)], "reps")).toEqual({ type: "up", label: "+2 kg" });
    expect(vsLastTime([set(9, 12.5)], [set(8, 14)], "reps")).toEqual({
      type: "down",
      label: "−1.5 kg",
    });
  });

  it("reports fewer reps and plural reps", () => {
    expect(vsLastTime([set(7)], [set(8)], "reps")).toEqual({ type: "down", label: "−1 rep" });
    expect(vsLastTime([set(10)], [set(8)], "reps")).toEqual({ type: "up", label: "+2 reps" });
  });

  it("says same, first time, or nothing", () => {
    expect(vsLastTime([set(8, 14)], [set(8, 14)], "reps")).toEqual({ type: "same" });
    expect(vsLastTime([set(8)], [], "reps")).toEqual({ type: "first" });
    expect(vsLastTime([set(8)], undefined, "reps")).toEqual({ type: "first" });
    expect(vsLastTime([], [set(8)], "reps")).toBeNull();
  });

  it("uses seconds for holds and minutes for durations", () => {
    const hold = (s: number): SetDraft => ({ warmup: false, segments: [seg({ seconds: s })] });
    expect(vsLastTime([hold(25)], [hold(20)], "time")).toEqual({ type: "up", label: "+5 s" });
    expect(vsLastTime([hold(1800)], [hold(1500)], "duration")).toEqual({
      type: "up",
      label: "+5 min",
    });
    expect(vsLastTime([hold(1810)], [hold(1800)], "duration")).toEqual({ type: "same" });
  });
});

describe("setsLine", () => {
  const names = new Map([["b1", "Gornation heavy"]]);

  it("lists reps with one shared load", () => {
    expect(setsLine([set(8, 14), set(8, 14), set(7, 14)], "reps", "bodyweight", names)).toBe(
      "8 · 8 · 7 @ +14 kg"
    );
  });

  it("leaves out the load when it varies or is none", () => {
    expect(setsLine([set(8, 14), set(6, 16)], "reps", "bodyweight", names)).toBe("8 · 6");
    expect(setsLine([set(10), set(9, null, true), set(9)], "reps", "bodyweight", names)).toBe(
      "10 · 9"
    );
  });

  it("names a shared band", () => {
    const banded: SetDraft = {
      warmup: false,
      segments: [seg({ reps: 6, bands: [{ equipmentId: "b1", wraps: 1 }] })],
    };
    expect(setsLine([banded, banded], "reps", "bodyweight", names)).toBe("6 · 6 @ Gornation heavy");
  });
});

describe("workoutVolumeKg", () => {
  it("sums reps × total load over work sets of rep exercises", () => {
    expect(
      workoutVolumeKg([
        {
          kind: "reps",
          sets: [
            { warmup: false, segments: [{ reps: 8, totalKg: 92 }] },
            { warmup: true, segments: [{ reps: 5, totalKg: 78 }] },
            { warmup: false, segments: [{ reps: 6, totalKg: null }] },
          ],
        },
        { kind: "time", sets: [{ warmup: false, segments: [{ reps: null, totalKg: 78 }] }] },
      ])
    ).toBe(736);
  });

  it("formats kilograms and tonnes", () => {
    expect(formatVolume(736.4)).toBe("736 kg");
    expect(formatVolume(3240)).toBe("3.2 tons");
    expect(formatVolume(1020)).toBe("1 ton");
  });
});

describe("easySetCount", () => {
  it("counts work sets tagged Easy, not warm-ups or skipped sets", () => {
    expect(
      easySetCount([
        { warmup: false, skipped: false, tags: '["easy"]' },
        { warmup: false, skipped: false, tags: '["easy","explosive"]' },
        { warmup: true, skipped: false, tags: '["easy"]' },
        { warmup: false, skipped: true, tags: '["easy"]' },
        { warmup: false, skipped: false, tags: '["hard"]' },
      ])
    ).toBe(2);
    expect(easySetCount([{ warmup: false, skipped: false, tags: "[]" }])).toBe(0);
  });
});

describe("finishSections", () => {
  const ex = (id: string, section: string, position: number) => ({
    id,
    section,
    position,
    supersetGroup: null,
  });

  it("groups by section in warm-up, main, accessory order, each by position", () => {
    expect(
      finishSections([
        ex("acc", "accessory", 0),
        ex("main2", "main", 1),
        ex("warm", "warmup", 0),
        ex("main1", "main", 0),
      ]).map(g => [g.section, g.list.map(e => e.id)])
    ).toEqual([
      ["warmup", ["warm"]],
      ["main", ["main1", "main2"]],
      ["accessory", ["acc"]],
    ]);
  });

  it("leaves out a section with no exercises", () => {
    expect(finishSections([ex("m", "main", 0)]).map(g => g.section)).toEqual(["main"]);
  });

  it("opens main and accessory, with warm-up folded", () => {
    expect([...FINISH_OPEN_SECTIONS].sort()).toEqual(["accessory", "main"]);
  });
});

describe("opensProgress", () => {
  it("opens main and accessory rows, not warm-ups or skipped ones", () => {
    expect(opensProgress("main", false)).toBe(true);
    expect(opensProgress("accessory", false)).toBe(true);
    expect(opensProgress("warmup", false)).toBe(false);
    expect(opensProgress("main", true)).toBe(false);
  });
});
