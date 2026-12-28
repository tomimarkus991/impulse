import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { db } from "../../../app/_layout";
import {
  dismissOffer,
  editPlan,
  exercisePlanRegions,
  loadActivePlans,
  loadAllPlanEvents,
  loadAllPlans,
  loadDismissals,
  loadPlanEvents,
  loadPlanSessions,
  loadReachedPlans,
  startPlan,
  stepPlan,
  stopPlan,
} from "../loadPlans";
import {
  exercisesTable,
  loadPlanEventTable,
  loadPlanTable,
  workoutExercisesTable,
  workoutSetSegmentsTable,
  workoutSetsTable,
  workoutsTable,
} from "../schema";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

/** Local noon of a yyyy-MM-dd, so the local day is that day in any time zone */
const day = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
};

const plan = { exerciseId: "ex1", loadKg: 8, targetKg: 10, stepKg: 1, weeksPerStep: 4 };

beforeEach(() => {
  for (const t of [
    loadPlanEventTable,
    loadPlanTable,
    workoutSetSegmentsTable,
    workoutSetsTable,
    workoutExercisesTable,
    workoutsTable,
    exercisesTable,
  ])
    db.delete(t).run();
  db.insert(exercisesTable)
    .values([
      { id: "ex1", name: "Wrist curl", kind: "reps", pattern: "pull" },
      { id: "ex2", name: "Pike push-up", kind: "reps", pattern: "push" },
    ])
    .run();
});

const kinds = async (exerciseId = "ex1") =>
  (await loadPlanEvents(exerciseId)).map(e => [e.kind, e.loadKg, e.date]);

describe("startPlan", () => {
  it("writes a plan from today and a started event", async () => {
    const p = await startPlan(plan, day("2026-12-01"));
    expect(p).toMatchObject({ ...plan, loadSince: "2026-12-01" });
    expect(await loadActivePlans()).toEqual([p]);
    expect(await kinds()).toEqual([["started", 8, "2026-12-01"]]);
    expect((await loadPlanEvents("ex1"))[0].planId).toBe(p.id);
  });
});

describe("editPlan", () => {
  it("restarts loadSince and logs restarted when the load changes", async () => {
    const p = await startPlan(plan, day("2026-12-01"));
    const e = await editPlan(
      p.id,
      { loadKg: 7, targetKg: 10, stepKg: 1, weeksPerStep: 4 },
      day("2026-12-05")
    );
    expect(e).toMatchObject({ loadKg: 7, loadSince: "2026-12-05" });
    expect(await loadActivePlans()).toEqual([e]);
    expect(await kinds()).toEqual([
      ["restarted", 7, "2026-12-05"],
      ["started", 8, "2026-12-01"],
    ]);
  });
  it("keeps loadSince and logs nothing when only the target changes", async () => {
    const p = await startPlan(plan, day("2026-12-01"));
    const e = await editPlan(
      p.id,
      { loadKg: 8, targetKg: 12, stepKg: 1, weeksPerStep: 4 },
      day("2026-12-05")
    );
    expect(e).toMatchObject({ targetKg: 12, loadSince: "2026-12-01" });
    expect(await kinds()).toEqual([["started", 8, "2026-12-01"]]);
  });
});

describe("stepPlan", () => {
  it("steps 8 → 9 and logs stepped", async () => {
    const p = await startPlan(plan, day("2026-12-01"));
    const r = await stepPlan(p.id, day("2026-12-29"));
    expect(r.reached).toBe(false);
    expect(r.plan).toMatchObject({ loadKg: 9, loadSince: "2026-12-29" });
    expect(await loadActivePlans()).toEqual([r.plan]);
    expect((await kinds())[0]).toEqual(["stepped", 9, "2026-12-29"]);
  });
  it("archives and logs reached when the step meets the target", async () => {
    const p = await startPlan({ ...plan, loadKg: 9 }, day("2026-12-01"));
    const r = await stepPlan(p.id, day("2026-12-29"));
    expect(r).toMatchObject({ reached: true, plan: { loadKg: 10 } });
    expect(await loadActivePlans()).toEqual([]);
    expect(
      (await kinds())
        .slice(0, 2)
        .map(k => k[0])
        .sort()
    ).toEqual(["reached", "stepped"]);
  });
});

describe("stepPlan twice", () => {
  it("steps once on a double tap: both calls read inside their own transaction", async () => {
    const p = await startPlan(plan, day("2026-12-01"));
    const [a, b] = await Promise.all([
      stepPlan(p.id, day("2026-12-29")),
      stepPlan(p.id, day("2026-12-29")),
    ]);
    expect(a.plan.loadKg).toBe(9);
    expect(b.plan.loadKg).toBe(9);
    expect((await loadActivePlans())[0].loadKg).toBe(9);
    expect((await kinds()).filter(k => k[0] === "stepped")).toHaveLength(1);
  });
  it("doesn't step a reached plan again, and still says reached", async () => {
    const p = await startPlan({ ...plan, loadKg: 9 }, day("2026-12-01"));
    await stepPlan(p.id, day("2026-12-29"));
    const again = await stepPlan(p.id, day("2026-12-30"));
    expect(again).toMatchObject({ reached: true, plan: { loadKg: 10 } });
    expect((await kinds()).filter(k => k[0] === "stepped")).toHaveLength(1);
  });
});

describe("loadReachedPlans", () => {
  it("returns plans reached at or after the time, not stopped or earlier ones", async () => {
    const early = await startPlan({ ...plan, loadKg: 9 }, day("2026-12-01"));
    await stepPlan(early.id, day("2026-12-10"));
    const late = await startPlan({ ...plan, exerciseId: "ex2", loadKg: 9 }, day("2026-12-01"));
    const since = day("2026-12-20");
    since.setHours(10);
    await stepPlan(late.id, day("2026-12-20"));
    const stopped = await startPlan({ ...plan, exerciseId: "ex3" }, day("2026-12-01"));
    await stopPlan(stopped.id, day("2026-12-21"));
    const reachedNow = await loadReachedPlans(since.toISOString());
    expect(reachedNow.map(p => [p.exerciseId, p.loadKg])).toEqual([["ex2", 10]]);
  });
});

describe("stopPlan", () => {
  it("archives and logs stopped", async () => {
    const p = await startPlan(plan, day("2026-12-01"));
    await stopPlan(p.id, day("2026-12-10"));
    expect(await loadActivePlans()).toEqual([]);
    expect((await kinds())[0]).toEqual(["stopped", 8, "2026-12-10"]);
    expect(db.select().from(loadPlanTable).get()!.archivedAt).not.toBeNull();
  });
});

describe("loadDismissals", () => {
  it("groups dismissed offers by exercise", async () => {
    await dismissOffer("ex1", "flag", day("2026-12-01"));
    await dismissOffer("ex1", "pain", day("2026-12-03"));
    await dismissOffer("ex2", "pain", day("2026-12-02"));
    await startPlan(plan, day("2026-12-04"));
    const d = await loadDismissals();
    expect(d.get("ex1")).toEqual(
      expect.arrayContaining([
        { offer: "flag", date: "2026-12-01" },
        { offer: "pain", date: "2026-12-03" },
      ])
    );
    expect(d.get("ex1")).toHaveLength(2);
    expect(d.get("ex2")).toEqual([{ offer: "pain", date: "2026-12-02" }]);
  });
});

describe("exercisePlanRegions", () => {
  it("takes the joints and primary muscles only", () => {
    const ex = {
      id: "custom",
      areas: '["elbow"]',
      muscles: '{"primary":["forearms"],"secondary":["biceps"]}',
      gluteParts: null,
      equipment: null,
      level: null,
      instructions: null,
    } as unknown as Parameters<typeof exercisePlanRegions>[0];
    expect(exercisePlanRegions(ex).sort()).toEqual(["elbow", "forearms"]);
  });
});

describe("loadPlanSessions", () => {
  let n = 0;
  const workout = (opts: {
    date: string;
    status?: string;
    rpe?: number | null;
    exerciseId?: string;
    sets: {
      warmup?: boolean;
      skipped?: boolean;
      tags?: string;
      exerciseId?: string | null;
      segs: { kg: number | null; reps: number; side?: string; kind?: string }[];
    }[];
  }) => {
    const wid = `w${++n}`;
    const weId = `we${n}`;
    db.insert(workoutsTable)
      .values({
        id: wid,
        status: opts.status ?? "finished",
        startedAt: day(opts.date).toISOString(),
        rpe: opts.rpe ?? null,
      })
      .run();
    db.insert(workoutExercisesTable)
      .values({
        id: weId,
        workoutId: wid,
        exerciseId: opts.exerciseId ?? "ex1",
        position: 0,
        status: "planned",
        targetMin: 8,
      })
      .run();
    opts.sets.forEach((s, i) => {
      const sid = `${weId}s${i}`;
      db.insert(workoutSetsTable)
        .values({
          id: sid,
          workoutExerciseId: weId,
          position: i,
          warmup: s.warmup ?? false,
          skipped: s.skipped ?? false,
          completedAt: day(opts.date).toISOString(),
          tags: s.tags ?? "[]",
          exerciseId: s.exerciseId ?? null,
        })
        .run();
      s.segs.forEach((g, j) =>
        db
          .insert(workoutSetSegmentsTable)
          .values({
            id: `${sid}g${j}`,
            workoutSetId: sid,
            position: j,
            reps: g.reps,
            loadKg: g.kg,
            side: g.side ?? "both",
            kind: g.kind ?? "full",
          })
          .run()
      );
    });
    return wid;
  };

  it("returns finished workouts' work sets with tags and RPE, oldest first", async () => {
    const late = workout({
      date: "2026-12-10",
      rpe: 6,
      sets: [
        { warmup: true, segs: [{ kg: 4, reps: 10 }] },
        { tags: '["hard"]', segs: [{ kg: 8, reps: 10 }] },
        { skipped: true, segs: [] },
        { exerciseId: "ex2", segs: [{ kg: 2, reps: 5 }] },
        {
          tags: '["pain"]',
          exerciseId: "ex1",
          segs: [
            { kg: 8, reps: 9, side: "left" },
            { kg: 8, reps: 7, side: "right" },
            { kg: 8, reps: 3, side: "right", kind: "partial" },
          ],
        },
      ],
    });
    const early = workout({ date: "2026-12-05", sets: [{ segs: [{ kg: null, reps: 12 }] }] });
    workout({ date: "2026-12-08", status: "cancelled", sets: [{ segs: [{ kg: 8, reps: 10 }] }] });
    workout({ date: "2026-12-09", exerciseId: "ex2", sets: [{ segs: [{ kg: 8, reps: 10 }] }] });
    workout({ date: "2026-12-01", sets: [{ segs: [{ kg: 8, reps: 10 }] }] });

    expect(await loadPlanSessions("ex1", "2026-12-05")).toEqual([
      {
        workoutId: early,
        date: "2026-12-05",
        rpe: null,
        targetMin: 8,
        sets: [{ loadKg: 0, reached: 12, tags: [], reserve: null }],
      },
      {
        workoutId: late,
        date: "2026-12-10",
        rpe: 6,
        targetMin: 8,
        sets: [
          { loadKg: 8, reached: 10, tags: ["hard"], reserve: null },
          { loadKg: 8, reached: 7, tags: ["pain"], reserve: null },
        ],
      },
    ]);
  });
});

describe("loadAllPlans and loadAllPlanEvents", () => {
  it("keep stopped plans and read every exercise, oldest first", async () => {
    const a = await startPlan(plan, day("2026-12-01"));
    const b = await startPlan({ ...plan, exerciseId: "ex2" }, day("2026-12-03"));
    await stopPlan(a.id, day("2026-12-05"));
    expect((await loadAllPlans()).map(p => p.id)).toEqual([a.id, b.id]);
    expect(await loadActivePlans()).toEqual([b]);
    expect((await loadAllPlanEvents()).map(e => [e.exerciseId, e.kind, e.date])).toEqual([
      ["ex1", "started", "2026-12-01"],
      ["ex2", "started", "2026-12-03"],
      ["ex1", "stopped", "2026-12-05"],
    ]);
  });
});
