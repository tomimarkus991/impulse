import { describe, expect, it } from "@jest/globals";
import { ghostSets, pickLastEntry, singleBands } from "../ghostValues";
import type { HistoryEntry, SetDraft } from "../types";

const set = (reps: number): SetDraft => ({
  warmup: false,
  segments: [{ kind: "full", side: "both", reps, seconds: null, loadKg: null, bands: [] }],
});
const entry = (
  id: string,
  presetId: number | null,
  startedAt: string,
  reps: number[]
): HistoryEntry => ({
  workoutExerciseId: id,
  presetId,
  startedAt,
  sets: reps.map(set),
});

describe("pickLastEntry", () => {
  const history = [
    entry("old-push", 1, "2026-10-01T08:00:00.000Z", [8, 8]),
    entry("new-pull", 2, "2026-10-05T08:00:00.000Z", [6]),
    entry("skipped-push", 1, "2026-10-06T08:00:00.000Z", []),
  ];

  it("prefers the latest entry from the same preset that has sets", () => {
    expect(pickLastEntry(history, 1)?.workoutExerciseId).toBe("old-push");
  });
  it("falls back to the latest entry from any preset", () => {
    expect(pickLastEntry(history, 9)?.workoutExerciseId).toBe("new-pull");
    expect(pickLastEntry(history, null)?.workoutExerciseId).toBe("new-pull");
  });
  it("returns null without history", () => {
    expect(pickLastEntry([], 1)).toBeNull();
  });
});

describe("ghostSets", () => {
  it("repeats the final set when more sets are planned", () => {
    expect(ghostSets([set(8), set(7)], 3).map(s => s?.segments[0].reps)).toEqual([8, 7, 7]);
  });
  it("shows last time's sets when nothing is planned (added exercise)", () => {
    expect(ghostSets([set(8), set(7)], 0).map(s => s?.segments[0].reps)).toEqual([8, 7]);
  });
  it("shows only the planned count when fewer are planned", () => {
    expect(ghostSets([set(8), set(7), set(6)], 2)).toHaveLength(2);
  });
  it("is empty rows (null) without history", () => {
    expect(ghostSets([], 3)).toEqual([null, null, null]);
  });
});

describe("singleBands", () => {
  it("uses every band once", () => {
    const doubled = {
      warmup: false,
      segments: [
        {
          kind: "full" as const,
          side: "both" as const,
          reps: 12,
          seconds: null,
          loadKg: null,
          bands: [{ equipmentId: "b1", wraps: 2 as const }],
        },
      ],
    };
    expect(singleBands(doubled).segments[0].bands).toEqual([{ equipmentId: "b1", wraps: 1 }]);
    expect(ghostSets([doubled], 1)[0]?.segments[0].bands[0].wraps).toBe(1);
  });
});
