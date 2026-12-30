import { describe, expect, it } from "@jest/globals";
import {
  addBlock,
  addOnTypes,
  blockLoadChange,
  blockType,
  confirmDraft,
  defaultDraft,
  editorInitial,
  fromDraft,
  removeBlock,
  setBlockLoad,
  setStartLoad,
  toDraft,
  updateBlock,
} from "../setBlocks";
import type { SegmentDraft, SetDraft } from "../types";

const seg = (over: Partial<SegmentDraft> = {}): SegmentDraft => ({
  kind: "full",
  side: "both",
  reps: 8,
  seconds: null,
  loadKg: null,
  bands: [],
  ...over,
});
const set = (...segments: SegmentDraft[]): SetDraft => ({ warmup: false, segments });
const band = { equipmentId: "heavy", wraps: 1 as const };

describe("fromDraft / toDraft", () => {
  it("round-trips a drop set: the second block keeps its own load", () => {
    const draft = set(seg({ reps: 8, loadKg: 20 }), seg({ reps: 5, loadKg: 10 }));
    const state = fromDraft(draft, false);
    expect(state.groups[0].start).toEqual({ loadKg: 20, bands: [] });
    expect(state.groups[0].blocks.map(blockType)).toEqual(["full", "drop"]);
    expect(toDraft(state)).toEqual(draft);
  });

  it("makes blocks with the load above inherit it", () => {
    const state = fromDraft(
      set(
        seg({ loadKg: 20, bands: [band] }),
        seg({ kind: "partial", reps: 3, loadKg: 20, bands: [band] })
      ),
      false
    );
    expect(state.groups[0].blocks.map(b => b.load)).toEqual([null, null]);
  });

  it("opens old per-side 'both' segments as LEFT with a mirrored RIGHT copy", () => {
    const state = fromDraft(set(seg({ reps: 6 })), true);
    expect(state.groups.map(g => g.side)).toEqual(["left", "right"]);
    expect(state.mirror).toBe(true);
    expect(toDraft(state).segments.map(s => [s.side, s.reps])).toEqual([
      ["left", 6],
      ["right", 6],
    ]);
  });

  it("keeps 'both' segments next to sided ones in old data", () => {
    const state = fromDraft(set(seg({ reps: 6 }), seg({ side: "left", reps: 2 })), true);
    expect(state.groups[0].blocks.map(b => b.reps)).toEqual([6, 2]);
  });

  it("does not mirror when LEFT and RIGHT differ", () => {
    const state = fromDraft(
      set(seg({ side: "left", reps: 6 }), seg({ side: "right", reps: 5 })),
      true
    );
    expect(state.mirror).toBe(false);
  });

  it("keeps sides found in the data even when the exercise is not per side", () => {
    const state = fromDraft(set(seg({ side: "left" }), seg({ side: "right" })), false);
    expect(state.groups.map(g => g.side)).toEqual(["left", "right"]);
  });
});

describe("defaultDraft / editorInitial", () => {
  it("starts at the bottom of the rep range", () => {
    expect(defaultDraft("reps", false, 8, 12).segments).toEqual([seg({ reps: 8 })]);
  });

  it("uses seconds for holds and minutes × 60 for durations", () => {
    expect(defaultDraft("time", false, 20, 30).segments[0].seconds).toBe(20);
    expect(defaultDraft("duration", false, 10, null).segments[0].seconds).toBe(600);
    // A max of 999 is "as many as you can", not a number to start from
    expect(defaultDraft("reps", false, null, 999).segments[0].reps).toBe(0);
    expect(defaultDraft("time", false, null, 999).segments[0].seconds).toBe(0);
    expect(defaultDraft("reps", false, 8, 999).segments[0].reps).toBe(8);
  });

  it("falls back to the top of the range, then to zero", () => {
    expect(defaultDraft("reps", false, null, 5).segments[0].reps).toBe(5);
    expect(defaultDraft("reps", false, null, null).segments[0].reps).toBe(0);
  });

  it("gives per-side exercises LEFT and RIGHT", () => {
    expect(defaultDraft("reps", true, 5, 8).segments.map(s => s.side)).toEqual(["left", "right"]);
  });

  it("✓ saves the ghost, or the target with no load when there is no history", () => {
    const ghost = set(seg({ reps: 11, loadKg: 5 }));
    expect(confirmDraft(ghost, "reps", false, 8, 12)).toBe(ghost);
    expect(confirmDraft(null, "reps", false, 8, 12)).toEqual(set(seg({ reps: 8 })));
    expect(confirmDraft(null, "time", true, 30, 45).segments).toEqual([
      seg({ side: "left", reps: null, seconds: 30 }),
      seg({ side: "right", reps: null, seconds: 30 }),
    ]);
  });

  it("splits a timed per-side row's seconds across the sides, like the timer logs them", () => {
    const seconds = (d: SetDraft) => d.segments.map(s => s.seconds);
    expect(seconds(defaultDraft("time", true, 120, 120, true))).toEqual([60, 60]);
    // The left side takes the odd second, the same as the warm-up timer
    expect(seconds(defaultDraft("time", true, 45, 45, true))).toEqual([23, 22]);
    expect(seconds(confirmDraft(null, "time", true, 120, 120, true))).toEqual([60, 60]);
    expect(toDraft(editorInitial(null, "time", true, 120, 120, true)).segments[0].seconds).toBe(60);
    // An untimed per-side hold's target is each side; a timed row on one side keeps it all
    expect(seconds(defaultDraft("time", true, 30, 30))).toEqual([30, 30]);
    expect(seconds(defaultDraft("time", false, 120, 120, true))).toEqual([120]);
  });

  it("prefers the ghost over the default", () => {
    const ghost = set(seg({ reps: 11, loadKg: 5 }));
    expect(toDraft(editorInitial(ghost, "reps", false, 8, 12))).toEqual(ghost);
    expect(toDraft(editorInitial(null, "reps", false, 8, 12)).segments[0].reps).toBe(8);
  });
});

describe("blocks", () => {
  const base = () => fromDraft(set(seg({ reps: 8, loadKg: 20 })), false);

  it("adds partials and negatives that inherit the load above", () => {
    const { state } = addBlock(base(), "both", "partial", "reps");
    const { state: s2 } = addBlock(state, "both", "negative", "reps");
    expect(toDraft(s2).segments.map(s => [s.kind, s.reps, s.loadKg])).toEqual([
      ["full", 8, 20],
      ["partial", 1, 20],
      ["negative", 1, 20],
    ]);
  });

  it("adds a drop as a Full block with its own copy of the load", () => {
    const { state, key } = addBlock(base(), "both", "drop", "reps");
    const block = state.groups[0].blocks.find(b => b.key === key)!;
    expect(blockType(block)).toBe("drop");
    expect(block.kind).toBe("full");
    expect(block.reps).toBe(8);
    // Same load as above until changed, so nothing to show yet
    expect(blockLoadChange(state, "both", key)).toBeNull();
    const dropped = setBlockLoad(state, "both", key, { loadKg: 10, bands: [] });
    expect(blockLoadChange(dropped, "both", key)).toEqual({ loadKg: 10, bands: [] });
    expect(toDraft(dropped).segments.map(s => s.loadKg)).toEqual([20, 10]);
  });

  it("does not copy a negative's seconds per rep into a drop", () => {
    let state = addBlock(base(), "both", "negative", "reps").state;
    const neg = state.groups[0].blocks[1].key;
    state = updateBlock(state, "both", neg, { reps: 2, seconds: 5 });
    const { state: dropped, key } = addBlock(state, "both", "drop", "reps");
    expect(dropped.groups[0].blocks.find(b => b.key === key)).toMatchObject({
      reps: 2,
      seconds: null,
    });
  });

  it("lets blocks below a drop inherit the dropped load", () => {
    let { state, key } = addBlock(base(), "both", "drop", "reps");
    state = setBlockLoad(state, "both", key, { loadKg: 10, bands: [] });
    state = addBlock(state, "both", "partial", "reps").state;
    expect(toDraft(state).segments.map(s => s.loadKg)).toEqual([20, 10, 10]);
  });

  it("moves inheriting blocks with the starting load, but not drops", () => {
    let { state, key } = addBlock(base(), "both", "drop", "reps");
    state = setBlockLoad(state, "both", key, { loadKg: 10, bands: [] });
    state = addBlock(state, "both", "partial", "reps").state;
    state = setStartLoad(state, "both", { loadKg: 25, bands: [band] });
    expect(toDraft(state).segments.map(s => [s.loadKg, s.bands.length])).toEqual([
      [25, 1],
      [10, 0],
      [10, 0],
    ]);
  });

  it("counts seconds in every block of a timed exercise", () => {
    const timed = fromDraft(set(seg({ reps: null, seconds: 20 })), false);
    const { state } = addBlock(timed, "both", "negative", "time");
    expect(toDraft(state).segments[1]).toMatchObject({ reps: null, seconds: 20 });
  });

  it("keeps the last block of a group", () => {
    const state = base();
    expect(removeBlock(state, "both", state.groups[0].blocks[0].key)).toBe(state);
  });

  it("steps and removes a block by key", () => {
    let { state, key } = addBlock(base(), "both", "negative", "reps");
    state = updateBlock(state, "both", key, { reps: 2, seconds: 5 });
    expect(toDraft(state).segments[1]).toMatchObject({ kind: "negative", reps: 2, seconds: 5 });
    state = removeBlock(state, "both", key);
    expect(toDraft(state).segments).toHaveLength(1);
  });
});

describe("per side", () => {
  const sided = () => editorInitial(null, "reps", true, 5, 8);

  it("RIGHT starts as a copy of LEFT and follows LEFT's edits", () => {
    let state = sided();
    const leftKey = state.groups[0].blocks[0].key;
    state = updateBlock(state, "left", leftKey, { reps: 7 });
    state = addBlock(state, "left", "partial", "reps").state;
    expect(toDraft(state).segments.map(s => [s.side, s.kind, s.reps])).toEqual([
      ["left", "full", 7],
      ["left", "partial", 1],
      ["right", "full", 7],
      ["right", "partial", 1],
    ]);
  });

  it("stops mirroring once RIGHT is edited", () => {
    let state = sided();
    const rightKey = state.groups[1].blocks[0].key;
    state = updateBlock(state, "right", rightKey, { reps: 4 });
    expect(state.mirror).toBe(false);
    state = updateBlock(state, "left", state.groups[0].blocks[0].key, { reps: 6 });
    expect(toDraft(state).segments.map(s => s.reps)).toEqual([6, 4]);
  });

  it("RIGHT starts with LEFT's load and follows it while mirroring", () => {
    let state = sided();
    state = setStartLoad(state, "left", { loadKg: 12, bands: [] });
    expect(toDraft(state).segments.map(s => s.loadKg)).toEqual([12, 12]);
  });

  it("gives RIGHT its own starting load once it is edited", () => {
    let state = sided();
    state = setStartLoad(state, "right", { loadKg: 12, bands: [band] });
    expect(state.mirror).toBe(false);
    state = setStartLoad(state, "left", { loadKg: 10, bands: [] });
    state = addBlock(state, "right", "partial", "reps").state;
    expect(toDraft(state).segments.map(s => [s.side, s.loadKg, s.bands.length])).toEqual([
      ["left", 10, 0],
      ["right", 12, 1],
      ["right", 12, 1],
    ]);
  });

  it("stops RIGHT following LEFT's load once RIGHT's blocks are edited", () => {
    let state = sided();
    state = updateBlock(state, "right", state.groups[1].blocks[0].key, { reps: 4 });
    state = setStartLoad(state, "left", { loadKg: 10, bands: [] });
    expect(toDraft(state).segments.map(s => s.loadKg)).toEqual([10, null]);
  });

  it("opens a set with differing side loads with a starting load per side", () => {
    const state = fromDraft(
      set(seg({ side: "left", reps: 5, loadKg: 10 }), seg({ side: "right", reps: 5, loadKg: 12 })),
      true
    );
    expect(state.groups.map(g => g.start.loadKg)).toEqual([10, 12]);
    expect(state.groups.flatMap(g => g.blocks.map(blockType))).toEqual(["full", "full"]);
    expect(state.mirror).toBe(false);
  });

  it("shows a drop against its own side's starting load", () => {
    const state = fromDraft(
      set(
        seg({ side: "left", reps: 5, loadKg: 10 }),
        seg({ side: "right", reps: 5, loadKg: 12 }),
        seg({ side: "right", reps: 3, loadKg: 10 })
      ),
      true
    );
    const right = state.groups[1];
    expect(blockLoadChange(state, "right", right.blocks[0].key)).toBeNull();
    expect(blockLoadChange(state, "right", right.blocks[1].key)?.loadKg).toBe(10);
  });
});

describe("addOnTypes", () => {
  it("offers reps every way to keep going", () => {
    expect(addOnTypes("reps")).toEqual(["partial", "negative", "drop"]);
  });

  it("offers a hold no slow lowering and no drop", () => {
    expect(addOnTypes("time")).toEqual(["partial"]);
    expect(addOnTypes("duration")).toEqual(["partial"]);
  });
});
