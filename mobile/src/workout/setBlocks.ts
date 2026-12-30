import type { BandUse, ExerciseKind, SegmentKind, Side } from "../db/types";
import { MAX_TARGET } from "./formatTarget";
import type { SegmentDraft, SetDraft } from "./types";

/** Load and bands of a block (or of a side group's start). */
export type Load = { loadKg: number | null; bands: BandUse[] };

/** One coloured block of the set editor. `load: null` inherits from the block above. */
export type Block = {
  key: number;
  kind: SegmentKind;
  reps: number | null;
  seconds: number | null;
  load: Load | null;
};

/** One side's blocks; its first block inherits `start`, the side's starting load. */
export type SideGroup = { side: Side; start: Load; blocks: Block[] };

/**
 * Set editor state. `groups` is one `both` group, or LEFT then RIGHT for per-side exercises.
 * While `mirror` is true, RIGHT is a copy of LEFT (starting load and blocks) and follows LEFT's edits.
 */
export type BlockSet = {
  warmup: boolean;
  groups: SideGroup[];
  mirror: boolean;
  nextKey: number;
};

export type BlockType = "full" | "partial" | "negative" | "drop";

/**
 * What "Keep going with" offers. A hold (or any timed set) has no lowering to slow and keeps its
 * load, so only a shorter-range finish fits it; reps get all three.
 */
export const addOnTypes = (kind: ExerciseKind): Exclude<BlockType, "full">[] =>
  kind === "reps" ? ["partial", "negative", "drop"] : ["partial"];

export const NO_LOAD: Load = { loadKg: null, bands: [] };

const bandKey = (bands: BandUse[]) =>
  bands
    .map(b => `${b.equipmentId}×${b.wraps}`)
    .sort()
    .join(",");

export const sameLoad = (a: Load, b: Load) =>
  (a.loadKg ?? null) === (b.loadKg ?? null) && bandKey(a.bands) === bandKey(b.bands);

const loadOf = (s: SegmentDraft): Load => ({ loadKg: s.loadKg, bands: s.bands });

/** The load each block of a group ends up with, top to bottom. */
export const resolvedLoads = (start: Load, blocks: Block[]): Load[] => {
  let prev = start;
  return blocks.map(b => (prev = b.load ?? prev));
};

const withSide = (groups: SideGroup[], side: Side, f: (g: SideGroup) => SideGroup) =>
  groups.map(g => (g.side === side ? f(g) : g));

/** Applies an edit to one side group, keeping RIGHT a copy of LEFT while mirroring. */
const editSide = (s: BlockSet, side: Side, f: (g: SideGroup) => SideGroup): BlockSet => {
  let groups = withSide(s.groups, side, f);
  let mirror = s.mirror;
  if (side === "right") mirror = false;
  if (mirror && side === "left") {
    const left = groups.find(g => g.side === "left")!;
    groups = withSide(groups, "right", g => ({
      ...g,
      start: { ...left.start, bands: [...left.start.bands] },
      blocks: left.blocks.map(b => ({ ...b })),
    }));
  }
  return { ...s, groups, mirror };
};

const editGroup = (s: BlockSet, side: Side, f: (blocks: Block[]) => Block[]): BlockSet =>
  editSide(s, side, g => ({ ...g, blocks: f(g.blocks) }));

/** A side's starting load; the first group's when the side isn't there. */
export const groupStart = (s: BlockSet, side: Side): Load =>
  (s.groups.find(g => g.side === side) ?? s.groups[0]).start;

const toBlocks = (segments: SegmentDraft[], start: Load, firstKey: number): Block[] => {
  let prev = start;
  return segments.map((seg, i) => {
    const load = loadOf(seg);
    const inherits = sameLoad(load, prev);
    prev = load;
    return {
      key: firstKey + i,
      kind: seg.kind,
      reps: seg.reps,
      seconds: seg.seconds,
      load: inherits ? null : load,
    };
  });
};

const sameGroups = (a: SideGroup, b: SideGroup) => {
  if (a.blocks.length !== b.blocks.length || !sameLoad(a.start, b.start)) return false;
  const la = resolvedLoads(a.start, a.blocks);
  const lb = resolvedLoads(b.start, b.blocks);
  return a.blocks.every(
    (x, i) =>
      x.kind === b.blocks[i].kind &&
      x.reps === b.blocks[i].reps &&
      x.seconds === b.blocks[i].seconds &&
      sameLoad(la[i], lb[i])
  );
};

const toGroup = (side: Side, segments: SegmentDraft[]): SideGroup => {
  const start = loadOf(segments[0]);
  return { side, start, blocks: toBlocks(segments, start, 0) };
};

/** Editor state from a ghost or a confirmed set. */
export const fromDraft = (draft: SetDraft, perSide: boolean): BlockSet => {
  const segments = draft.segments.length ? draft.segments : [emptyBlockSegment("both")];
  const sided = perSide || segments.some(s => s.side !== "both");

  if (!sided) {
    const group = toGroup("both", segments);
    return {
      warmup: draft.warmup,
      groups: [group],
      mirror: false,
      nextKey: group.blocks.length,
    };
  }

  // Old per-side data logged as "both" opens as LEFT, with RIGHT a copy of it when it has none
  const leftSegs = segments.filter(s => s.side !== "right");
  const rightSegs = segments.filter(s => s.side === "right");
  const left = leftSegs.length ? leftSegs : rightSegs;
  const right = rightSegs.length ? rightSegs : left;
  // Each side starts from its own first segment's load (10/12 kg per side)
  const leftGroup = toGroup("left", left);
  const rightGroup = toGroup("right", right);
  return {
    warmup: draft.warmup,
    groups: [leftGroup, rightGroup],
    mirror: sameGroups(leftGroup, rightGroup),
    nextKey: Math.max(leftGroup.blocks.length, rightGroup.blocks.length),
  };
};

/** Segments to save: every block with its resolved load and its group's side. */
export const toDraft = (s: BlockSet): SetDraft => ({
  warmup: s.warmup,
  segments: s.groups.flatMap(g => {
    const loads = resolvedLoads(g.start, g.blocks);
    return g.blocks.map((b, i) => ({
      kind: b.kind,
      side: g.side,
      reps: b.reps,
      seconds: b.seconds,
      loadKg: loads[i].loadKg,
      bands: loads[i].bands,
    }));
  }),
});

const emptyBlockSegment = (side: Side): SegmentDraft => ({
  kind: "full",
  side,
  reps: null,
  seconds: null,
  loadKg: null,
  bands: [],
});

/** The bottom of the target range, in the unit a segment stores. */
const targetValue = (kind: ExerciseKind, targetMin: number | null, targetMax: number | null) => {
  // A max of 999 means "as many as you can": nothing to start from
  const n = targetMin ?? (targetMax === MAX_TARGET ? null : targetMax);
  if (kind === "reps") return { reps: n ?? 0, seconds: null };
  // A run starts at its target km (in metres) with no time yet
  if (kind === "distance") return { reps: null, seconds: null, distanceM: n };
  return { reps: null, seconds: n == null ? 0 : kind === "duration" ? n * 60 : n };
};

/**
 * A set with no history: one Full block at the bottom of the target range (8 for 8–12). A timed
 * per-side row's seconds are both sides together, so each side gets its half, split like the
 * warm-up timer logs it (the left side takes the odd second): 120 s → 60 s each side.
 */
export const defaultDraft = (
  kind: ExerciseKind,
  perSide: boolean,
  targetMin: number | null,
  targetMax: number | null,
  timed = false
): SetDraft => {
  const value = targetValue(kind, targetMin, targetMax);
  const sides: Side[] = perSide ? ["left", "right"] : ["both"];
  const total = value.seconds;
  const split = timed && perSide && total != null;
  const left = split ? Math.ceil(total / 2) : 0;
  return {
    warmup: false,
    segments: sides.map(side => ({
      ...emptyBlockSegment(side),
      ...value,
      ...(split ? { seconds: side === "left" ? left : total - left } : {}),
    })),
  };
};

/** What ✓ on an unconfirmed row saves: the ghost, or the default when there is no history. */
export const confirmDraft = (
  ghost: SetDraft | null,
  kind: ExerciseKind,
  perSide: boolean,
  targetMin: number | null,
  targetMax: number | null,
  timed = false
): SetDraft => ghost ?? defaultDraft(kind, perSide, targetMin, targetMax, timed);

/** What the editor opens with: the ghost (last time's set) when there is one, else the default. */
export const editorInitial = (
  ghost: SetDraft | null,
  kind: ExerciseKind,
  perSide: boolean,
  targetMin: number | null,
  targetMax: number | null,
  timed = false
): BlockSet =>
  fromDraft(ghost ?? defaultDraft(kind, perSide, targetMin, targetMax, timed), perSide);

/**
 * Appends a block to a side group. Every new block inherits the load above it; a drop is a Full
 * block that takes that load as its own, so the caller can open it to change. Returns the key.
 */
export const addBlock = (
  s: BlockSet,
  side: Side,
  type: BlockType,
  kind: ExerciseKind
): { state: BlockSet; key: number } => {
  const key = s.nextKey;
  const group = s.groups.find(g => g.side === side)!;
  const above = group.blocks.at(-1);
  const aboveLoad = resolvedLoads(group.start, group.blocks).at(-1) ?? group.start;
  const timed = kind !== "reps";
  const block: Block =
    type === "drop"
      ? {
          key,
          kind: "full",
          reps: timed ? null : (above?.reps ?? 0),
          // A negative's seconds per rep don't carry over to a Full block
          seconds: timed ? (above?.seconds ?? 0) : null,
          load: { ...aboveLoad, bands: [...aboveLoad.bands] },
        }
      : {
          key,
          kind: type,
          reps: timed ? null : 1,
          seconds: timed ? (above?.seconds ?? 0) : null,
          load: null,
        };
  const next = editGroup(s, side, blocks => [...blocks, block]);
  return { state: { ...next, nextKey: key + 1 }, key };
};

export const updateBlock = (
  s: BlockSet,
  side: Side,
  key: number,
  patch: Partial<Pick<Block, "reps" | "seconds" | "kind">>
): BlockSet =>
  editGroup(s, side, blocks => blocks.map(b => (b.key === key ? { ...b, ...patch } : b)));

/** Removes a block; the last block of a group stays. */
export const removeBlock = (s: BlockSet, side: Side, key: number): BlockSet => {
  const group = s.groups.find(g => g.side === side);
  if (!group || group.blocks.length <= 1) return s;
  return editGroup(s, side, blocks => blocks.filter(b => b.key !== key));
};

/**
 * Changes one side's starting load; its blocks that inherit follow it. While mirroring, RIGHT
 * follows LEFT's start too; editing RIGHT's start stops the mirror.
 */
export const setStartLoad = (s: BlockSet, side: Side, load: Load): BlockSet =>
  editSide(s, side, g => ({ ...g, start: load }));

/**
 * Gives one block its own load (a drop). The editor keeps it even when it equals the load above;
 * saved segments carry no flag, so reopening the set shows it as inheriting again.
 */
export const setBlockLoad = (s: BlockSet, side: Side, key: number, load: Load): BlockSet =>
  editGroup(s, side, blocks => blocks.map(b => (b.key === key ? { ...b, load } : b)));

export const setWarmup = (s: BlockSet, warmup: boolean): BlockSet => ({ ...s, warmup });

/** The load a block shows as `↓ +10 kg`: only when it differs from the block above. */
export const blockLoadChange = (s: BlockSet, side: Side, key: number): Load | null => {
  const group = s.groups.find(g => g.side === side);
  if (!group) return null;
  const i = group.blocks.findIndex(b => b.key === key);
  if (i < 0) return null;
  const loads = resolvedLoads(group.start, group.blocks);
  const above = i === 0 ? group.start : loads[i - 1];
  return sameLoad(loads[i], above) ? null : loads[i];
};

/** The block's colour category: a Full block with its own load is a Drop. */
export const blockType = (b: Block): BlockType => (b.kind === "full" && b.load ? "drop" : b.kind);

/** Reps or seconds of a block, for the mix bar. */
export const blockSize = (b: Block) => Math.max(1, b.reps ?? b.seconds ?? 0);
