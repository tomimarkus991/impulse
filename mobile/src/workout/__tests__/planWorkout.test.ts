import { describe, expect, it } from "@jest/globals";
import { defaultSegments, planFromTemplate, resolveEventPreset } from "../planWorkout";

const preset = (id: number, title: string, archived = false) => ({
  id,
  title,
  archived,
  emoji: null,
  color: "#000",
  locked: false,
  pinned: false,
  position: 0,
});

describe("planFromTemplate", () => {
  it("copies targets and kg, and carries the last note, falling back to the template note", () => {
    let n = 0;
    const rows = planFromTemplate(
      "w1",
      [
        {
          id: "t1",
          presetId: 1,
          exerciseId: "pull",
          position: 0,
          section: "main",
          supersetGroup: "A",
          sets: 3,
          targetMin: 6,
          targetMax: 8,
          restSec: 180,
          note: "template note",
          loadKg: 20,
          setLoadsKg: null,
          bands: null,
          targetChangedAt: null,
          targetHintSeenAt: null,
          stepSeenAt: null,
          timed: false,
          groupId: null,
          groupItemId: null,
        },
        {
          id: "t2",
          presetId: 1,
          exerciseId: "dip",
          position: 1,
          section: "main",
          supersetGroup: null,
          sets: 2,
          targetMin: null,
          targetMax: null,
          restSec: null,
          note: "rings 7",
          loadKg: null,
          setLoadsKg: null,
          bands: null,
          targetChangedAt: null,
          targetHintSeenAt: null,
          stepSeenAt: null,
          timed: false,
          groupId: null,
          groupItemId: null,
        },
      ],
      new Map([["pull", "last time: slow negatives"]]),
      () => `id${++n}`
    );
    expect(rows).toEqual([
      {
        id: "id1",
        workoutId: "w1",
        exerciseId: "pull",
        position: 0,
        section: "main",
        supersetGroup: "A",
        plannedSets: 3,
        targetMin: 6,
        targetMax: 8,
        restSec: 180,
        targetLoadKg: 20,
        targetSetLoadsKg: null,
        targetBands: null,
        status: "planned",
        note: "last time: slow negatives",
        plannedDrafts: null,
        bumpUndone: false,
        warmupPlan: null,
        guardrail: null,
        timed: false,
        rewarm: false,
      },
      {
        id: "id2",
        workoutId: "w1",
        exerciseId: "dip",
        position: 1,
        section: "main",
        supersetGroup: null,
        plannedSets: 2,
        targetMin: null,
        targetMax: null,
        restSec: null,
        targetLoadKg: null,
        targetSetLoadsKg: null,
        targetBands: null,
        status: "planned",
        note: "rings 7",
        plannedDrafts: null,
        bumpUndone: false,
        warmupPlan: null,
        guardrail: null,
        timed: false,
        rewarm: false,
      },
    ]);
  });
});

describe("planFromTemplate timed", () => {
  it("copies a timed row's flag with its seconds", () => {
    const item = {
      id: "t1",
      presetId: 1,
      exerciseId: "pull",
      position: 0,
      section: "warmup",
      supersetGroup: null,
      sets: 1,
      targetMin: 60,
      targetMax: 60,
      restSec: null,
      note: null,
      loadKg: null,
      setLoadsKg: null,
      bands: null,
      targetChangedAt: null,
      targetHintSeenAt: null,
      stepSeenAt: null,
      timed: true,
      groupId: null,
      groupItemId: null,
    };
    const [we] = planFromTemplate("w1", [item], new Map(), () => "we1");
    expect(we).toMatchObject({ timed: true, targetMin: 60, targetMax: 60 });
  });
});

describe("resolveEventPreset", () => {
  const presets = [preset(1, "Push"), preset(2, "Pull", true), preset(3, "Pull")];
  // Events dated before migration 0010 (2 Dec 2026) predate the preset link
  const old = "2026-11-20T16:00:00.000Z";
  const recent = "2026-12-10T16:00:00.000Z";
  it("uses presetId, archived or not", () => {
    expect(resolveEventPreset({ presetId: 2, title: "x", start: recent }, presets)?.id).toBe(2);
  });
  it("falls back to a non-archived preset with the same title for old events", () => {
    expect(resolveEventPreset({ presetId: null, title: "Pull", start: old }, presets)?.id).toBe(3);
    expect(resolveEventPreset({ presetId: null, title: "Nope", start: old }, presets)).toBeNull();
  });
  it("never matches a typed event to a preset by its title", () => {
    expect(
      resolveEventPreset({ presetId: null, title: "Pull", start: recent }, presets)
    ).toBeNull();
  });
});

describe("defaultSegments", () => {
  it("gives L and R for per-side exercises", () => {
    expect(defaultSegments(true).map(s => s.side)).toEqual(["left", "right"]);
    expect(defaultSegments(false).map(s => s.side)).toEqual(["both"]);
  });
});
