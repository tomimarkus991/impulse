import { describe, expect, it } from "@jest/globals";
import { draftWithLoad, ghostSets, pickLastEntry, singleBands, startingLoad } from "../ghostValues";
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

const loaded = (reps: number, ...loads: (number | null)[]): SetDraft => ({
  warmup: false,
  segments: loads.map(loadKg => ({
    kind: "full" as const,
    side: "both" as const,
    reps,
    seconds: null,
    loadKg,
    bands: [],
  })),
});

describe("startingLoad", () => {
  it("is the first work set's kg", () => {
    expect(startingLoad([loaded(8, 20), loaded(6, 30)])).toBe(20);
  });
  it("skips warm-ups and is null without any kg", () => {
    expect(startingLoad([{ ...loaded(10, 5), warmup: true }, loaded(8, 20)])).toBe(20);
    expect(startingLoad([loaded(8, null)])).toBeNull();
    expect(startingLoad([])).toBeNull();
  });
});

describe("ghostSets with the routine's kg", () => {
  it("uses the routine's kg in place of last time's", () => {
    const ghosts = ghostSets([loaded(8, 20), loaded(6, 30)], 2, 25);
    expect(ghosts.map(g => g?.segments[0].loadKg)).toEqual([25, 25]);
    expect(ghosts.map(g => g?.segments[0].reps)).toEqual([8, 6]);
  });
  it("keeps a drop's lighter kg", () => {
    const [ghost] = ghostSets([loaded(8, 20, 10)], 1, 25);
    expect(ghost?.segments.map(s => s.loadKg)).toEqual([25, 10]);
  });
  it("keeps last time's kg without a routine kg", () => {
    const ghosts = ghostSets([loaded(8, 20), loaded(6, 30)], 2, null);
    expect(ghosts.map(g => g?.segments[0].loadKg)).toEqual([20, 30]);
  });
});

describe("draftWithLoad", () => {
  it("starts an empty set at the routine's kg", () => {
    expect(draftWithLoad(null, true, 20)?.segments.map(s => [s.side, s.loadKg])).toEqual([
      ["left", 20],
      ["right", 20],
    ]);
  });
  it("leaves things alone without a routine kg", () => {
    expect(draftWithLoad(null, false, null)).toBeNull();
    expect(draftWithLoad(loaded(8, 30), false, null)?.segments[0].loadKg).toBe(30);
  });
  it("replaces a copied set's starting kg", () => {
    expect(draftWithLoad(loaded(8, 30), false, 25)?.segments[0].loadKg).toBe(25);
  });
});

describe("ghostSets with a kg per set", () => {
  const blank = { warmup: false, segments: [{ ...set(8).segments[0], loadKg: null }] };

  it("gives each row its own kg", () => {
    const ghosts = ghostSets([loaded(8, 20), loaded(6, 20)], 3, [10, 12.5, 15]);
    expect(ghosts.map(g => g?.segments[0].loadKg)).toEqual([10, 12.5, 15]);
  });

  it("starts rows without history from the blank set at their kg", () => {
    const ghosts = ghostSets([], 2, [10, 15], blank);
    expect(ghosts.map(g => g?.segments[0].loadKg)).toEqual([10, 15]);
  });

  it("keeps rows without history or kg empty", () => {
    expect(ghostSets([], 2, [null, null], blank)).toEqual([null, null]);
  });
});

describe("ghostSets with the routine's bands", () => {
  const blank = { warmup: false, segments: [{ ...set(8).segments[0] }] };
  const banded = (reps: number, ...bandsBySegment: string[][]): SetDraft => ({
    warmup: false,
    segments: bandsBySegment.map(ids => ({
      ...set(reps).segments[0],
      bands: ids.map(equipmentId => ({ equipmentId, wraps: 1 as const })),
    })),
  });
  const ids = (g: SetDraft | null) =>
    g ? g.segments.map(s => s.bands.map(b => b.equipmentId)) : null;

  it("puts each row's planned bands in place of last time's", () => {
    const ghosts = ghostSets([banded(8, ["old"]), banded(6, ["old"])], 3, null, blank, [
      ["g"],
      ["r"],
      [],
    ]);
    expect(ghosts.map(ids)).toEqual([[["g"]], [["r"]], [[]]]);
    expect(ghosts.map(g => g?.segments[0].reps)).toEqual([8, 6, 6]);
  });

  it("keeps a drop's own bands, changing only those that matched the start", () => {
    const [ghost] = ghostSets([banded(8, ["old"], ["old"], ["light"])], 1, null, blank, [["g"]]);
    expect(ids(ghost)).toEqual([["g"], ["g"], ["light"]]);
  });

  it("starts rows without history from the blank set with their bands", () => {
    expect(ghostSets([], 2, null, blank, [["g"], []]).map(ids)).toEqual([[["g"]], null]);
  });

  it("keeps last time's bands when the routine plans none", () => {
    expect(ghostSets([banded(8, ["old"])], 1, null, blank, null).map(ids)).toEqual([[["old"]]]);
  });
});

describe("ghostSets keeps a band and kg apart", () => {
  const blank = { warmup: false, segments: [{ ...set(8).segments[0] }] };
  const withBoth = (reps: number, loadKg: number | null, bandIds: string[]): SetDraft => ({
    warmup: false,
    segments: [
      {
        ...set(reps).segments[0],
        loadKg,
        bands: bandIds.map(equipmentId => ({ equipmentId, wraps: 1 as const })),
      },
    ],
  });
  const load = (g: SetDraft | null) =>
    g ? { kg: g.segments[0].loadKg, bands: g.segments[0].bands.map(b => b.equipmentId) } : null;

  it("drops last time's kg on a row planned with only a band", () => {
    // Last time +6 kg dips, now the routine plans a band: the band alone, not +6 kg and a band
    const ghosts = ghostSets([withBoth(8, 6, [])], 1, null, blank, [["gornation"]]);
    expect(ghosts.map(load)).toEqual([{ kg: null, bands: ["gornation"] }]);
    expect(ghosts[0]?.segments[0].reps).toBe(8);
  });

  it("drops last time's band on a row planned with only kg", () => {
    const ghosts = ghostSets([withBoth(8, null, ["red"])], 1, 5, blank, null);
    expect(ghosts.map(load)).toEqual([{ kg: 5, bands: [] }]);
  });

  it("works per row: a band row and a kg row from the same history", () => {
    const ghosts = ghostSets([withBoth(8, 6, ["red"])], 2, [null, 10], blank, [["g"], []]);
    expect(ghosts.map(load)).toEqual([
      { kg: null, bands: ["g"] },
      { kg: 10, bands: [] },
    ]);
  });

  it("keeps a drop's own kg when the band replaces the start", () => {
    const drop: SetDraft = {
      warmup: false,
      segments: [withBoth(8, 20, []).segments[0], { ...withBoth(6, 10, []).segments[0] }],
    };
    const [ghost] = ghostSets([drop], 1, null, blank, [["g"]]);
    expect(ghost?.segments.map(s => s.loadKg)).toEqual([null, 10]);
  });

  it("leaves last time's set alone when the routine plans neither", () => {
    expect(ghostSets([withBoth(8, 6, ["red"])], 1, null, blank, null).map(load)).toEqual([
      { kg: 6, bands: ["red"] },
    ]);
  });

  it("keeps both when the routine plans both", () => {
    expect(ghostSets([withBoth(8, 6, [])], 1, 4, blank, [["g"]]).map(load)).toEqual([
      { kg: 4, bands: ["g"] },
    ]);
  });
});
