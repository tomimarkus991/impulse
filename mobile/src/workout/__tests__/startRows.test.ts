import { describe, expect, it } from "@jest/globals";
import { plannedStartRows, startRowsFor, type StartItem } from "../startRows";
import type { HistoryEntry, SetDraft } from "../types";

const set = (
  reps: number | null,
  loadKg: number | null,
  seconds: number | null = null
): SetDraft => ({
  warmup: false,
  segments: [{ kind: "full", side: "both", reps, seconds, loadKg, bands: [] }],
});
const item = (over: Partial<StartItem> = {}): StartItem => ({
  kind: "reps",
  perSide: false,
  plannedSets: 3,
  targetMin: 8,
  targetMax: 12,
  targetLoadKg: null,
  targetSetLoadsKg: null,
  targetBands: null,
  timed: false,
  ...over,
});
const kgs = (rows: (SetDraft | null)[]) => rows.map(r => r?.segments[0].loadKg ?? null);

describe("plannedStartRows", () => {
  it("caps last time's reps at the goal's top", () => {
    const { rows, last } = plannedStartRows(
      item(),
      [set(15, null), set(13, null), set(10, null)],
      new Map()
    );
    expect(rows.map(r => r?.segments[0].reps)).toEqual([12, 12, 10]);
    // Last time's own sets stay as they were, for "last time 15"
    expect(last.map(r => r.segments[0].reps)).toEqual([15, 13, 10]);
  });

  it("doesn't cap a timed row's seconds", () => {
    const { rows } = plannedStartRows(
      item({ kind: "time", targetMin: 20, targetMax: 30, timed: true }),
      [set(null, null, 45)],
      new Map()
    );
    expect(rows[0]?.segments[0].seconds).toBe(45);
  });

  it("starts from last time's sets, one row per planned set", () => {
    const { rows } = plannedStartRows(item(), [set(10, 80), set(9, 80)], new Map());
    expect(kgs(rows)).toEqual([80, 80, 80]);
    expect(rows.map(r => r?.segments[0].reps)).toEqual([10, 9, 9]);
  });

  it("puts the routine's kg on each row, unless last time was heavier", () => {
    expect(
      kgs(plannedStartRows(item({ targetLoadKg: 70 }), [set(10, 80)], new Map()).rows)
    ).toEqual([80, 80, 80]);
    expect(
      kgs(plannedStartRows(item({ targetSetLoadsKg: "[90,85]" }), [set(10, 80)], new Map()).rows)
    ).toEqual([90, 85, 85]);
  });

  it("starts a row with no history from the target with the routine's kg", () => {
    const { rows } = plannedStartRows(item({ plannedSets: 2, targetLoadKg: 40 }), [], new Map());
    expect(rows).toEqual([set(8, 40), set(8, 40)]);
  });

  it("leaves the timer's seconds-only sets out of an untimed reps row", () => {
    const { last } = plannedStartRows(item(), [set(null, null, 30), set(10, null)], new Map());
    expect(last).toEqual([set(10, null)]);
  });
});

describe("startRowsFor", () => {
  const we = (over: Partial<StartItem> = {}, step: number | null = 2.5) => {
    const { kind, perSide, ...rest } = item(over);
    return {
      ...rest,
      exerciseId: "bench",
      exercise: { kind, perSide, loadStepKg: step, timeStepSec: null },
    };
  };
  const entry = (sets: SetDraft[], targetMax: number | null = 12): HistoryEntry =>
    ({ sets, targetMax, plannedSets: 3 }) as unknown as HistoryEntry;
  const ctx = { bands: [], bandsById: new Map() };

  it("starts from plannedStartRows with no bump below the top of the range", () => {
    const last = [set(10, 80), set(10, 80), set(9, 80)];
    const out = startRowsFor(we(), last, entry(last), ctx);
    expect(out.rows).toEqual(plannedStartRows(item(), last, new Map()).rows);
    expect(out.bump).toBeNull();
    expect(out.reason).toBeNull();
  });

  it("steps up by the exercise's kg step when every set hit the top", () => {
    const last = [set(12, 80), set(12, 80), set(12, 80)];
    const out = startRowsFor(we(), last, entry(last), ctx);
    expect(out.loadStepKg).toBe(2.5);
    expect(out.bump?.kinds).toEqual(["kg"]);
    expect(kgs(out.bump!.rows)).toEqual([82.5, 82.5, 82.5]);
    expect(out.reason).toBe("▲ +2.5 kg — you hit 12, 12, 12 last time");
  });

  it("plans a tendon plan's kg on every row with no bump", () => {
    const last = [set(12, 10), set(12, 10), set(12, 10)];
    const out = startRowsFor(we(), last, entry(last), { ...ctx, planLoadKg: 8 });
    expect(kgs(out.rows)).toEqual([8, 8, 8]);
    expect(out.rows.map(r => r?.segments[0].reps)).toEqual([12, 12, 12]);
    expect(out.bump).toBeNull();
    expect(out.reason).toBeNull();
  });

  it("keeps the bump when the plan's kg is null", () => {
    const last = [set(12, 80), set(12, 80), set(12, 80)];
    const out = startRowsFor(we(), last, entry(last), { ...ctx, planLoadKg: null });
    expect(out.bump?.kinds).toEqual(["kg"]);
  });
});
