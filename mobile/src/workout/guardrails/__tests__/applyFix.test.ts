import { describe, expect, it } from "@jest/globals";
import { guardrailRows, planFixWrites, type PlanExercise } from "../applyFix";
import type { Fix, GuardrailAction, WeGuardrail } from "../types";
import type { BandInfo } from "../../progress/types";
import type { SegmentDraft, SetDraft } from "../../types";

const we = (id: string, extra: Partial<PlanExercise> = {}): PlanExercise => ({
  id,
  exerciseId: `ex-${id}`,
  pattern: "vertical_pull",
  plannedSets: 4,
  section: "main",
  status: "planned",
  guardrail: null,
  ...extra,
});
const act = (id: string, fix: Fix): GuardrailAction => ({
  id,
  key: id,
  kind: "fix",
  fix,
  level: 1,
  createdAt: "2025-12-01T00:00:00.000Z",
  until: null,
  appliedWorkoutId: null,
  undoneAt: null,
});
const g = (extra: Partial<WeGuardrail> = {}): WeGuardrail => ({
  actionIds: [],
  plannedSetsBefore: 4,
  loadPct: null,
  noBump: false,
  added: false,
  skipped: false,
  undone: false,
  ...extra,
});
const none = new Map<string, number>();
const NOW = new Date(2025, 11, 10, 12);
/** No exercise with a tendon plan */
const noPlans = new Set<string>();
/** The cap's week ends after NOW: its sets left still count */
const WEEK_END = new Date(2025, 11, 15).toISOString();

describe("planFixWrites", () => {
  it("eases in: 60% of the sets rounded up, load at 60%, no bump, next step", () => {
    const out = planFixWrites(
      [we("a")],
      [act("e", { kind: "easeIn", step: 0 })],
      none,
      NOW,
      noPlans
    );
    expect(out.updates).toEqual([
      { weId: "a", plannedSets: 3, guardrail: g({ actionIds: ["e"], loadPct: 0.6, noBump: true }) },
    ]);
    expect(out.applied).toEqual([{ id: "e", fix: { kind: "easeIn", step: 1 } }]);
  });
  it("takes last time's sets for plannedSets 0", () => {
    const out = planFixWrites(
      [we("a", { plannedSets: 0 })],
      [act("e", { kind: "easeIn", step: 0 })],
      new Map([["ex-a", 5]]),
      NOW,
      noPlans
    );
    expect(out.updates[0]).toMatchObject({
      plannedSets: 3,
      guardrail: { plannedSetsBefore: 0 },
    });
  });
  it("leaves the count of plannedSets 0 with no last time, but keeps the flags", () => {
    const out = planFixWrites(
      [we("a", { plannedSets: 0 })],
      [act("e", { kind: "easeIn", step: 0 })],
      none,
      NOW,
      noPlans
    );
    expect(out.updates[0]).toMatchObject({ plannedSets: 0, guardrail: { loadPct: 0.6 } });
  });
  it("deload halves the sets rounded up, lighter day keeps 70%", () => {
    const until = "2025-12-08T00:00:00.000Z";
    const five = [we("a", { plannedSets: 5 })];
    expect(
      planFixWrites(five, [act("d", { kind: "deload", until })], none, NOW, noPlans).updates[0]
    ).toEqual({
      weId: "a",
      plannedSets: 3,
      guardrail: g({ actionIds: ["d"], plannedSetsBefore: 5, noBump: true }),
    });
    expect(
      planFixWrites(five, [act("l", { kind: "lighter" })], none, NOW, noPlans).updates[0]
        .plannedSets
    ).toBe(4);
  });
  it("cuts at least one set from 2 or 3, and leaves 1 set alone", () => {
    const fixes: Fix[] = [
      { kind: "lighter" },
      { kind: "easeIn", step: 0 },
      { kind: "easeIn", step: 1 },
      { kind: "deload", until: "2025-12-08T00:00:00.000Z" },
    ];
    for (const fix of fixes) {
      const sets = (n: number) =>
        planFixWrites([we("a", { plannedSets: n })], [act("x", fix)], none, NOW, noPlans).updates[0]
          .plannedSets;
      expect([sets(1), sets(2), sets(3)]).toEqual([1, 1, 2]);
    }
  });
  it("leaves warm-up section and skipped exercises untouched", () => {
    const out = planFixWrites(
      [we("w", { section: "warmup" }), we("s", { status: "skipped" }), we("a")],
      [act("l", { kind: "lighter" })],
      none,
      NOW,
      noPlans
    );
    expect(out.updates.map(u => u.weId)).toEqual(["a"]);
  });
  it("caps the pattern from its last exercise first, keeping 1 set each", () => {
    const cap = (maxSets: number): Fix => ({
      kind: "cap",
      pattern: "vertical_pull",
      maxSets,
      weekEnd: WEEK_END,
    });
    const two = [
      we("a", { plannedSets: 3 }),
      we("b", { plannedSets: 3 }),
      we("c", { pattern: "squat" }),
    ];
    expect(planFixWrites(two, [act("c", cap(-3))], none, NOW, noPlans).updates).toEqual([
      { weId: "a", plannedSets: 1, guardrail: g({ actionIds: ["c"], plannedSetsBefore: 3 }) },
      { weId: "b", plannedSets: 1, guardrail: g({ actionIds: ["c"], plannedSetsBefore: 3 }) },
    ]);
    // 6 sets down to 4: the last exercise gives 2
    expect(planFixWrites(two, [act("c", cap(4))], none, NOW, noPlans).updates).toEqual([
      { weId: "b", plannedSets: 1, guardrail: g({ actionIds: ["c"], plannedSetsBefore: 3 }) },
    ]);
  });
  it("cuts a cap used after its week to 1 set per exercise: its sets left were that week's", () => {
    const cap: Fix = {
      kind: "cap",
      pattern: "vertical_pull",
      maxSets: 4,
      weekEnd: new Date(NOW.getTime() - 3_600_000).toISOString(),
    };
    const two = [we("a", { plannedSets: 3 }), we("b", { plannedSets: 3 })];
    expect(
      planFixWrites(two, [act("c", cap)], none, NOW, noPlans).updates.map(u => u.plannedSets)
    ).toEqual([1, 1]);
  });
  it("leaves a cap unapplied when no exercise has its pattern", () => {
    const cap: Fix = { kind: "cap", pattern: "squat", maxSets: 2, weekEnd: WEEK_END };
    expect(planFixWrites([we("a")], [act("c", cap)], none, NOW, noPlans)).toEqual({
      updates: [],
      adds: [],
      skips: [],
      swaps: [],
      applied: [],
    });
  });
  it("adds an exercise back with last time's sets, unless it's already there", () => {
    const fix: Fix = { kind: "addBack", exerciseId: "ex-z" };
    const out = planFixWrites([we("a")], [act("b", fix)], new Map([["ex-z", 2]]), NOW, noPlans);
    expect(out.adds).toEqual([
      {
        exerciseId: "ex-z",
        plannedSets: 2,
        guardrail: g({ actionIds: ["b"], plannedSetsBefore: 2, added: true, addedBy: "b" }),
      },
    ]);
    expect(out.applied).toEqual([{ id: "b", fix }]);
    const there = planFixWrites([we("z")], [act("b", fix)], none, NOW, noPlans);
    expect(there.adds).toEqual([]);
    expect(there.applied).toEqual([{ id: "b", fix }]);
  });
  it("keeps an added exercise's add-back when a later fix eases it in", () => {
    const added = we("z", {
      plannedSets: 2,
      status: "added",
      guardrail: g({ actionIds: ["b"], plannedSetsBefore: 2, added: true, addedBy: "b" }),
    });
    const out = planFixWrites([added], [act("e", { kind: "easeIn", step: 0 })], none, NOW, noPlans);
    expect(out.updates[0].guardrail).toEqual(
      g({
        actionIds: ["b", "e"],
        plannedSetsBefore: 2,
        added: true,
        addedBy: "b",
        loadPct: 0.6,
        noBump: true,
      })
    );
  });
  it("adds back only into a workout of a preset the exercise was trained in", () => {
    const fix: Fix = { kind: "addBack", exerciseId: "ex-z" };
    const lastSets = new Map([["ex-z", 2]]);
    const presets = new Map([["ex-z", new Set<number | null>([1, 2])]]);
    const legs = planFixWrites([we("a")], [act("b", fix)], lastSets, NOW, noPlans, {
      presetId: 3,
      presets,
    });
    expect(legs.adds).toEqual([]);
    expect(legs.applied).toEqual([]);
    const push = planFixWrites([we("a")], [act("b", fix)], lastSets, NOW, noPlans, {
      presetId: 1,
      presets,
    });
    expect(push.adds.map(x => x.exerciseId)).toEqual(["ex-z"]);
    expect(push.applied).toEqual([{ id: "b", fix }]);
  });
  it("keeps an add-back queued when the workout has no working exercise", () => {
    const fix: Fix = { kind: "addBack", exerciseId: "ex-z" };
    const lastSets = new Map([["ex-z", 2]]);
    for (const exercises of [
      [],
      [we("w", { section: "warmup" })],
      [we("s", { status: "skipped" })],
    ]) {
      const out = planFixWrites(exercises, [act("b", fix)], lastSets, NOW, noPlans);
      expect(out.adds).toEqual([]);
      expect(out.applied).toEqual([]);
    }
  });
  it("skips only the exercises the spot hurt on, and stays queued when none is there", () => {
    const spot = { kind: "joint" as const, part: "elbow", side: "left" as const };
    const fix: Fix = { kind: "skip", exerciseIds: ["ex-a"], spot };
    const out = planFixWrites([we("a"), we("b")], [act("p", fix)], none, NOW, noPlans);
    expect(out.skips).toEqual([
      {
        weId: "a",
        spot,
        guardrail: g({ actionIds: ["p"], skipped: true, statusBefore: "planned" }),
      },
    ]);
    expect(out.updates).toEqual([]);
    expect(out.applied).toEqual([{ id: "p", fix }]);
    expect(planFixWrites([we("b")], [act("p", fix)], none, NOW, noPlans).applied).toEqual([]);
  });
  it("a skip before an ease in leaves the skipped exercise out of the update", () => {
    const spot = { kind: "joint" as const, part: "elbow", side: null };
    const out = planFixWrites(
      [we("a"), we("b")],
      [
        act("p", { kind: "skip", exerciseIds: ["ex-a"], spot }),
        act("e", { kind: "easeIn", step: 0 }),
      ],
      none,
      NOW,
      noPlans
    );
    expect(out.updates.map(u => [u.weId, u.plannedSets])).toEqual([["b", 3]]);
  });
  it("keeps an earlier fix's guardrail and doesn't change the input", () => {
    const before = g({ actionIds: ["old"], plannedSetsBefore: 6 });
    const out = planFixWrites(
      [we("a", { guardrail: before })],
      [act("l", { kind: "lighter" })],
      none,
      NOW,
      noPlans
    );
    expect(out.updates[0].guardrail).toEqual(
      g({ actionIds: ["old", "l"], plannedSetsBefore: 6, noBump: true })
    );
    expect(before.actionIds).toEqual(["old"]);
  });
  it("gives the same result whichever comes first, a skip or an ease in", () => {
    const spot = { kind: "joint" as const, part: "elbow", side: null };
    const skip = act("p", { kind: "skip", exerciseIds: ["ex-a"], spot });
    const easeIn = act("e", { kind: "easeIn", step: 0 });
    const exs = [we("a"), we("b")];
    const skipFirst = planFixWrites(exs, [skip, easeIn], none, NOW, noPlans);
    const easeFirst = planFixWrites(exs, [easeIn, skip], none, NOW, noPlans);
    expect(easeFirst.updates).toEqual(skipFirst.updates);
    expect(easeFirst.skips).toEqual(skipFirst.skips);
    expect(easeFirst.skips[0].guardrail).toEqual(
      g({ actionIds: ["p"], skipped: true, statusBefore: "planned" })
    );
  });
  it("starts a fresh guardrail when a new fix touches an undone exercise", () => {
    const undone = g({ actionIds: ["old"], loadPct: 0.6, noBump: true, undone: true });
    const out = planFixWrites(
      [we("a", { guardrail: undone })],
      [act("c", { kind: "cap", pattern: "vertical_pull", maxSets: 2, weekEnd: WEEK_END })],
      none,
      NOW,
      noPlans
    );
    expect(out.updates[0].guardrail).toEqual(g({ actionIds: ["old", "c"] }));
  });
  it("keeps a lighter version picked before the fix", () => {
    const version = { kind: "lighter" as const, plannedSetsBefore: 4 };
    const only = g({ undone: true, plannedSetsBefore: 4, version });
    const out = planFixWrites(
      [we("a", { plannedSets: 2, guardrail: only })],
      [act("c", { kind: "cap", pattern: "vertical_pull", maxSets: 1, weekEnd: WEEK_END })],
      none,
      NOW,
      noPlans
    );
    expect(out.updates[0].guardrail).toEqual(
      g({ actionIds: ["c"], plannedSetsBefore: 2, version })
    );
  });
  it("starts a deload's 7 days at its first workout, and keeps them after", () => {
    const fix: Fix = { kind: "deload", until: "2025-12-01T00:00:00.000Z" };
    const first = planFixWrites([we("a")], [act("d", fix)], none, NOW, noPlans);
    expect(first.applied).toEqual([
      { id: "d", fix: { kind: "deload", until: new Date(2025, 11, 17, 12).toISOString() } },
    ]);
    const later = planFixWrites(
      [we("a")],
      [{ ...act("d", fix), appliedWorkoutId: "w1" }],
      none,
      NOW,
      noPlans
    );
    expect(later.applied).toEqual([{ id: "d", fix }]);
  });
  it("counts a cap already under its limit as applied without touching an exercise", () => {
    const cap: Fix = { kind: "cap", pattern: "vertical_pull", maxSets: 10, weekEnd: WEEK_END };
    const out = planFixWrites(
      [we("a", { plannedSets: 3 }), we("b", { plannedSets: 3 })],
      [act("c", cap)],
      none,
      NOW,
      noPlans
    );
    expect(out.updates).toEqual([]);
    expect(out.applied).toEqual([{ id: "c", fix: cap }]);
  });
  it("eases in at 80% on the second step, still one set fewer", () => {
    const out = planFixWrites(
      [we("a")],
      [act("e", { kind: "easeIn", step: 1 })],
      none,
      NOW,
      noPlans
    );
    expect(out.updates[0]).toEqual({
      weId: "a",
      plannedSets: 3,
      guardrail: g({ actionIds: ["e"], loadPct: 0.8, noBump: true }),
    });
    expect(out.applied).toEqual([{ id: "e", fix: { kind: "easeIn", step: 2 } }]);
  });
  it("stacks an ease in and a deload", () => {
    const out = planFixWrites(
      [we("a")],
      [act("e", { kind: "easeIn", step: 0 }), act("d", { kind: "deload", until: "x" })],
      none,
      NOW,
      noPlans
    );
    // 4 → 3 (60%) → 2 (50%)
    expect(out.updates[0]).toEqual({
      weId: "a",
      plannedSets: 2,
      guardrail: g({ actionIds: ["e", "d"], loadPct: 0.6, noBump: true }),
    });
  });
});

describe("planFixWrites: easing a spot back in", () => {
  const spot = { kind: "muscle" as const, part: "traps", side: null };
  const ease = (step: number, ids = ["ex-a", "ex-b"]): Fix => ({
    kind: "easeSpot",
    exerciseIds: ids,
    spot,
    step,
  });
  const easier = new Map([["ex-a", "ex-a-easy"]]);

  it("step 1 swaps an exercise with a ladder for the step below, keeping its sets", () => {
    const out = planFixWrites(
      [we("a"), we("b"), we("c")],
      [act("s", ease(1))],
      none,
      NOW,
      noPlans,
      undefined,
      easier
    );
    expect(out.swaps).toEqual([{ weId: "a", exerciseId: "ex-a-easy" }]);
    expect(out.updates).toEqual([
      {
        weId: "a",
        plannedSets: 4,
        guardrail: g({ actionIds: ["s"], noBump: true, easeStep: 1, swappedFrom: "ex-a" }),
      },
      {
        weId: "b",
        plannedSets: 4,
        guardrail: g({ actionIds: ["s"], loadPct: 0.6, noBump: true, easeStep: 1 }),
      },
    ]);
    expect(out.applied).toEqual([{ id: "s", fix: ease(2) }]);
  });
  it("step 2 keeps the exercise itself at 80%", () => {
    const out = planFixWrites(
      [we("a")],
      [act("s", ease(2))],
      none,
      NOW,
      noPlans,
      undefined,
      easier
    );
    expect(out.swaps).toEqual([]);
    expect(out.updates[0].guardrail).toEqual(
      g({ actionIds: ["s"], loadPct: 0.8, noBump: true, easeStep: 2 })
    );
    expect(out.applied).toEqual([{ id: "s", fix: ease(3) }]);
  });
  it("stays queued for a workout with none of its exercises", () => {
    const out = planFixWrites(
      [we("c")],
      [act("s", ease(1))],
      none,
      NOW,
      noPlans,
      undefined,
      easier
    );
    expect(out).toMatchObject({ updates: [], swaps: [], applied: [] });
  });
  it("keeps the lower load % when an ease in touches the exercise too", () => {
    const out = planFixWrites(
      [we("b")],
      [act("s", ease(2)), act("e", { kind: "easeIn", step: 0 })],
      none,
      NOW,
      noPlans
    );
    expect(out.updates[0].guardrail).toMatchObject({ loadPct: 0.6, easeStep: 2 });
  });
  it("leaves an exercise with a tendon plan alone and still eases the others", () => {
    const out = planFixWrites(
      [we("a"), we("b")],
      [act("s", ease(1))],
      none,
      NOW,
      new Set(["ex-a"]),
      undefined,
      easier
    );
    expect(out.swaps).toEqual([]);
    expect(out.updates).toEqual([
      {
        weId: "b",
        plannedSets: 4,
        guardrail: g({ actionIds: ["s"], loadPct: 0.6, noBump: true, easeStep: 1 }),
      },
    ]);
    expect(out.applied).toEqual([{ id: "s", fix: ease(2) }]);
  });
  it("stays queued when every exercise it names has a tendon plan", () => {
    const out = planFixWrites(
      [we("a"), we("b")],
      [act("s", ease(2))],
      none,
      NOW,
      new Set(["ex-a", "ex-b"])
    );
    expect(out).toMatchObject({ updates: [], swaps: [], applied: [] });
  });
  it("leaves an exercise a pain skip took out", () => {
    const out = planFixWrites(
      [we("a"), we("b")],
      [act("s", ease(1)), act("p", { kind: "skip", exerciseIds: ["ex-a"], spot })],
      none,
      NOW,
      noPlans,
      undefined,
      easier
    );
    expect(out.swaps).toEqual([]);
    expect(out.updates.map(u => u.weId)).toEqual(["b"]);
  });
});

const seg = (extra: Partial<SegmentDraft>): SegmentDraft =>
  ({
    kind: "full",
    side: "both",
    reps: 5,
    seconds: null,
    loadKg: null,
    bands: [],
    ...extra,
  }) as SegmentDraft;
const row = (s: Partial<SegmentDraft>): SetDraft => ({ warmup: false, segments: [seg(s)] });
const band = (id: string, assistKg: number | null): [string, BandInfo] => [
  id,
  { id, name: id, assistKg, strength: "medium" },
];
const bands = new Map([band("b10", 10), band("b20", 20), band("b30", 30), band("u", null)]);
const ease = g({ loadPct: 0.6 });

describe("guardrailRows", () => {
  it("takes the added kg down to the % on the plate step", () => {
    expect(guardrailRows([row({ loadKg: 20 })], ease, 2.5, bands)[0]!.segments[0].loadKg).toBe(10);
    expect(guardrailRows([row({ loadKg: 20 })], ease, 1, bands)[0]!.segments[0].loadKg).toBe(12);
  });
  it("lets a small added load on a bodyweight exercise go to 0 kg", () => {
    expect(guardrailRows([row({ loadKg: 2.5 })], ease, 2.5, bands)[0]!.segments[0].loadKg).toBe(0);
  });
  it("keeps an external load at one plate step at least, or as it was when lighter", () => {
    const kg = (load: number) =>
      guardrailRows([row({ loadKg: load })], ease, 2.5, bands, true)[0]!.segments[0].loadKg;
    expect(kg(2.5)).toBe(2.5);
    expect(kg(4)).toBe(2.5);
    expect(kg(2)).toBe(2);
    expect(kg(20)).toBe(10);
  });
  it("moves a banded row to the weakest rated band with more help", () => {
    const [r] = guardrailRows([row({ bands: [{ equipmentId: "b10", wraps: 1 }] })], ease, 1, bands);
    expect(r!.segments[0].bands).toEqual([{ equipmentId: "b20", wraps: 1 }]);
  });
  it("keeps the strongest band when none helps more", () => {
    const rows = [row({ bands: [{ equipmentId: "b30", wraps: 1 }] })];
    expect(guardrailRows(rows, ease, 1, bands)).toEqual(rows);
  });
  it("leaves a row with an unrated band as it is", () => {
    const rows = [row({ bands: [{ equipmentId: "u", wraps: 1 }] })];
    expect(guardrailRows(rows, ease, 1, bands)).toEqual(rows);
  });
  it("returns the rows as they are when undone, with no load % or no guardrail", () => {
    const rows = [row({ loadKg: 20 }), null];
    expect(guardrailRows(rows, g({ loadPct: 0.6, undone: true }), 1, bands)).toBe(rows);
    expect(guardrailRows(rows, g({ noBump: true }), 1, bands)).toBe(rows);
    expect(guardrailRows(rows, null, 1, bands)).toBe(rows);
  });
  it("leaves warm-up rows as they are", () => {
    const warm: SetDraft = { warmup: true, segments: [seg({ loadKg: 20 })] };
    expect(guardrailRows([warm], ease, 1, bands)[0]).toBe(warm);
  });
  it("counts a double wrap twice when picking more help", () => {
    const [r] = guardrailRows([row({ bands: [{ equipmentId: "b10", wraps: 2 }] })], ease, 1, bands);
    expect(r!.segments[0].bands).toEqual([{ equipmentId: "b30", wraps: 1 }]);
  });
  it("eases reps and hold time of a row with no kg or bands only for a spot", () => {
    const spotEase = g({ loadPct: 0.6, easeStep: 1 });
    expect(guardrailRows([row({ reps: 10 })], spotEase, 1, bands)[0]!.segments[0].reps).toBe(6);
    expect(guardrailRows([row({ reps: 1 })], spotEase, 1, bands)[0]!.segments[0].reps).toBe(1);
    const [held] = guardrailRows([row({ reps: null, seconds: 30 })], spotEase, 1, bands);
    expect(held!.segments[0].seconds).toBe(20);
    expect(guardrailRows([row({ reps: 10 })], ease, 1, bands)[0]!.segments[0].reps).toBe(10);
  });
  it("just scales the kg without a usable plate step", () => {
    expect(guardrailRows([row({ loadKg: 20 })], ease, 0, bands)[0]!.segments[0].loadKg).toBe(12);
    expect(guardrailRows([row({ loadKg: 20 })], ease, NaN, bands)[0]!.segments[0].loadKg).toBe(12);
  });
});
