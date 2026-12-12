import { describe, expect, it } from "@jest/globals";
import type { WeGuardrail } from "../guardrails/types";
import {
  applyVersion,
  versionExample,
  versionLines,
  versionPlan,
  versionSetCount,
  workoutVersion,
} from "../lightVersion";
import type { SetDraft } from "../types";

const kg = (loadKg: number, reps = 8, warmup = false): SetDraft => ({
  warmup,
  segments: [{ kind: "full", side: "both", reps, seconds: null, loadKg, bands: [] }],
});
const reps = (n: number): SetDraft => ({
  warmup: false,
  segments: [{ kind: "full", side: "both", reps: n, seconds: null, loadKg: null, bands: [] }],
});
const hold = (seconds: number): SetDraft => ({
  warmup: false,
  segments: [{ kind: "full", side: "both", reps: null, seconds, loadKg: null, bands: [] }],
});
const kgOf = (r: SetDraft | null) => r?.segments[0].loadKg;

describe("versionSetCount", () => {
  it("keeps the plan on full, halves it rounded up on lighter, and keeps one on minimum", () => {
    expect(versionSetCount(4, "full")).toBe(4);
    expect(versionSetCount(4, "lighter")).toBe(2);
    expect(versionSetCount(3, "lighter")).toBe(2);
    expect(versionSetCount(1, "lighter")).toBe(1);
    expect(versionSetCount(5, "minimum")).toBe(1);
    expect(versionSetCount(0, "lighter")).toBe(0);
    expect(versionSetCount(0, "minimum")).toBe(0);
  });
});

describe("applyVersion", () => {
  it("leaves the rows as they are on full", () => {
    const rows = [kg(80), kg(80), kg(80)];
    expect(applyVersion(rows, "full")).toBe(rows);
  });

  it("halves the sets at 70% load on lighter, rounded down to 2.5 kg", () => {
    const out = applyVersion([kg(80), kg(80), kg(80)], "lighter");
    expect(out.map(kgOf)).toEqual([55, 55]);
    expect(out[0]!.segments[0].reps).toBe(8);
  });

  it("keeps one set at 50% load on minimum", () => {
    expect(applyVersion([kg(80), kg(80), kg(80)], "minimum").map(kgOf)).toEqual([40]);
    expect(applyVersion([kg(40), kg(40), kg(40)], "lighter").map(kgOf)).toEqual([27.5, 27.5]);
  });

  it("rounds to the exercise's own kg step when it has one", () => {
    expect(applyVersion([kg(23)], "lighter", { loadStepKg: 1 }).map(kgOf)).toEqual([16]);
    expect(applyVersion([kg(23)], "lighter", { loadStepKg: 0.5 }).map(kgOf)).toEqual([16]);
  });

  it("keeps the logged rows and only changes the ones still to do", () => {
    const rows = [kg(100), kg(100), kg(80), kg(80), kg(80)];
    // 2 done, 3 left: 2 of them stay at 70%
    expect(applyVersion(rows, "lighter", { done: 2 }).map(kgOf)).toEqual([100, 100, 55, 55]);
    expect(applyVersion(rows, "minimum", { done: 2 }).map(kgOf)).toEqual([100, 100, 40]);
    // Nothing left to do: nothing changes
    expect(applyVersion(rows, "minimum", { done: 5 })).toEqual(rows);
  });

  it("keeps reps on lighter and halves them on minimum for a row without kg", () => {
    expect(applyVersion([reps(12), reps(12), reps(12)], "lighter")).toEqual([reps(12), reps(12)]);
    expect(applyVersion([reps(12), reps(12), reps(12)], "minimum")).toEqual([reps(6)]);
    expect(applyVersion([reps(5)], "minimum")).toEqual([reps(3)]);
  });

  it("scales a hold's seconds like reps", () => {
    expect(applyVersion([hold(30), hold(30)], "lighter")).toEqual([hold(30)]);
    expect(applyVersion([hold(30), hold(30)], "minimum")).toEqual([hold(15)]);
  });

  it("never takes an external load to nothing, but lets added kg go", () => {
    expect(applyVersion([kg(4)], "minimum", { external: true }).map(kgOf)).toEqual([2.5]);
    expect(applyVersion([kg(2)], "minimum", { external: true }).map(kgOf)).toEqual([2]);
    expect(applyVersion([kg(2)], "minimum").map(kgOf)).toEqual([null]);
  });

  it("rounds the kg to the nearest step, so Lighter stays above Minimum", () => {
    expect(applyVersion([kg(10)], "lighter").map(kgOf)).toEqual([7.5]);
    expect(applyVersion([kg(10)], "minimum").map(kgOf)).toEqual([5]);
    expect(applyVersion([kg(4)], "minimum").map(kgOf)).toEqual([2.5]);
  });

  it("never rounds back up to the full kg", () => {
    expect(applyVersion([kg(2.5)], "lighter").map(kgOf)).toEqual([null]);
    expect(applyVersion([kg(2.5)], "lighter", { external: true }).map(kgOf)).toEqual([2.5]);
  });

  it("leaves warm-up rows and empty rows alone", () => {
    const w = kg(60, 5, true);
    expect(applyVersion([w], "minimum")).toEqual([w]);
    expect(applyVersion([null, null], "lighter")).toEqual([null]);
  });

  it("changes every block's kg", () => {
    const blocks: SetDraft = {
      warmup: false,
      segments: [
        { kind: "full", side: "both", reps: 8, seconds: null, loadKg: 60, bands: [] },
        { kind: "full", side: "both", reps: 6, seconds: null, loadKg: 40, bands: [] },
      ],
    };
    expect(applyVersion([blocks], "minimum")[0]!.segments.map(s => s.loadKg)).toEqual([30, 20]);
  });
});

const ex = (
  name: string,
  rows: (SetDraft | null)[],
  more: Partial<{ section: string; status: string; done: number; loadStepKg: number }> = {}
) => ({ name, rows, section: "main", status: "planned", ...more });

describe("versionExample", () => {
  it("shows the first main exercise with a load, before and after", () => {
    const exercises = [
      ex("Arm circles", [reps(10)], { section: "warmup" }),
      ex("Dips", [reps(12), reps(12), reps(12)]),
      ex("Bench press", [kg(80), kg(80), kg(80)]),
    ];
    expect(versionExample(exercises, "lighter")).toEqual({
      name: "Bench press",
      before: "3 × 80 kg",
      after: "2 × 55 kg",
    });
    expect(versionExample(exercises, "minimum")).toEqual({
      name: "Bench press",
      before: "3 × 80 kg",
      after: "1 × 40 kg",
    });
  });

  it("falls back to the first main exercise when none has a load", () => {
    const exercises = [ex("Dips", [reps(12), reps(12), reps(12)]), ex("Plank", [hold(30)])];
    expect(versionExample(exercises, "minimum")).toEqual({
      name: "Dips",
      before: "3 × 12",
      after: "1 × 6",
    });
  });

  it("counts only the sets still to do, and passes over skipped exercises", () => {
    const exercises = [
      ex("Squat", [kg(100), kg(100)], { status: "skipped" }),
      ex("Bench press", [kg(80), kg(80), kg(80), kg(80)], { done: 1 }),
    ];
    expect(versionExample(exercises, "lighter")).toEqual({
      name: "Bench press",
      before: "3 × 80 kg",
      after: "2 × 55 kg",
    });
  });

  it("is null with nothing left to do", () => {
    expect(versionExample([ex("Bench press", [kg(80)], { done: 1 })], "lighter")).toBeNull();
    expect(versionExample([], "lighter")).toBeNull();
  });
});

describe("versionLines", () => {
  const exercises = [
    ex("Bench press", [kg(80), kg(80), kg(80)]),
    ex("Overhead press", [kg(40), kg(40), kg(40)]),
    ex("Dips", [reps(12), reps(12), reps(12)]),
    ex("Plank", [hold(30), hold(30)]),
    ex("Curl", [kg(12), kg(12)]),
  ];

  it("lists up to three exercises, then how many more", () => {
    expect(versionLines(exercises, "lighter")).toEqual([
      "Bench press 3 × 80 → 2 × 55 kg",
      "Overhead press 3 × 40 → 2 × 27.5 kg",
      "Dips 3 × 12 → 2 × 12",
      "+2 more",
    ]);
  });

  it("puts each side's unit when they differ, and leaves out the warm-up", () => {
    expect(
      versionLines(
        [ex("Warm", [reps(10)], { section: "warmup" }), ex("Plank", [hold(30), hold(30)])],
        "minimum"
      )
    ).toEqual(["Plank 2 × 30 → 1 × 15 s"]);
  });
});

const g = (over: Partial<WeGuardrail> = {}): WeGuardrail => ({
  actionIds: ["a1"],
  plannedSetsBefore: 4,
  loadPct: null,
  noBump: true,
  added: false,
  skipped: false,
  undone: false,
  ...over,
});
const we = (
  id: string,
  plannedSets: number,
  more: Partial<{
    section: string;
    status: string;
    done: number;
    lastCount: number;
    guardrail: string | null;
  }> = {}
) => ({
  id,
  plannedSets,
  section: "main",
  status: "planned",
  done: 0,
  lastCount: 0,
  guardrail: null,
  ...more,
});

describe("versionPlan", () => {
  it("cuts the sets still to do and keeps the plan to come back to", () => {
    const plan = versionPlan(
      [we("a", 4), we("b", 3, { done: 1 }), we("w", 2, { section: "warmup" })],
      "lighter"
    );
    expect(plan.updates).toEqual([
      {
        weId: "a",
        plannedSets: 2,
        guardrail: expect.objectContaining({ version: { kind: "lighter", plannedSetsBefore: 4 } }),
      },
      {
        weId: "b",
        plannedSets: 2,
        guardrail: expect.objectContaining({ version: { kind: "lighter", plannedSetsBefore: 3 } }),
      },
    ]);
    expect(plan.dropped).toBe(3);
  });

  it("stores a version with no fix of its own as undone, so the fix lines ignore it", () => {
    const [u] = versionPlan([we("a", 4)], "minimum").updates;
    expect(u.guardrail).toEqual({
      actionIds: [],
      plannedSetsBefore: 4,
      loadPct: null,
      noBump: false,
      added: false,
      skipped: false,
      undone: true,
      version: { kind: "minimum", plannedSetsBefore: 4 },
    });
  });

  it("counts 'as many as last time' from last time's sets and gives the 0 back on full", () => {
    const [u] = versionPlan([we("a", 0, { lastCount: 4 })], "lighter").updates;
    expect(u.plannedSets).toBe(2);
    const back = versionPlan(
      [we("a", 2, { lastCount: 4, guardrail: JSON.stringify(u.guardrail) })],
      "full"
    );
    expect(back.updates).toEqual([{ weId: "a", plannedSets: 0, guardrail: null }]);
  });

  it("switches from one version to another from the plan before either", () => {
    const lighter = versionPlan([we("a", 4)], "lighter").updates[0];
    const text = JSON.stringify(lighter.guardrail);
    // A set logged under lighter: 3 left of the 4, minimum keeps 1 of them
    const plan = versionPlan([we("a", 2, { done: 1, guardrail: text })], "minimum");
    expect(plan.updates[0]).toEqual(
      expect.objectContaining({ plannedSets: 2 }) as unknown as (typeof plan.updates)[number]
    );
    expect(plan.updates[0].guardrail?.version).toEqual({ kind: "minimum", plannedSetsBefore: 4 });
    expect(plan.dropped).toBe(0);
  });

  it("gives back the plan on full and keeps a guardrail fix's own part", () => {
    const fixed = g({ version: { kind: "lighter", plannedSetsBefore: 3 } });
    const plan = versionPlan([we("a", 2, { guardrail: JSON.stringify(fixed) })], "full");
    expect(plan.updates).toEqual([{ weId: "a", plannedSets: 3, guardrail: g() }]);
    expect(plan.dropped).toBe(-1);
  });

  it("adds the version beside a live guardrail fix", () => {
    const plan = versionPlan([we("a", 3, { guardrail: JSON.stringify(g()) })], "minimum");
    expect(plan.updates[0].guardrail).toEqual(
      g({ version: { kind: "minimum", plannedSetsBefore: 3 } })
    );
  });

  it("leaves skipped exercises, done exercises and exercises with nothing planned alone", () => {
    const plan = versionPlan(
      [we("s", 3, { status: "skipped" }), we("d", 3, { done: 3 }), we("e", 0)],
      "minimum"
    );
    expect(plan.updates).toEqual([]);
    expect(plan.dropped).toBe(0);
  });

  it("does nothing on full when no version is on", () => {
    expect(versionPlan([we("a", 3)], "full").updates).toEqual([]);
  });
});

describe("workoutVersion", () => {
  it("reads the version off the exercises, full when none has one", () => {
    expect(workoutVersion([{ section: "main", guardrail: null }])).toBe("full");
    expect(
      workoutVersion([
        { section: "main", guardrail: JSON.stringify(g()) },
        {
          section: "main",
          guardrail: JSON.stringify(g({ version: { kind: "minimum", plannedSetsBefore: 3 } })),
        },
      ])
    ).toBe("minimum");
  });
});
