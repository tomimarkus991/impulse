import { describe, expect, it } from "@jest/globals";
import { buildCatalogue, LIB } from "../catalogue";
import { evaluate, type EvaluateInput } from "../evaluate";
import { goalBadges } from "../goals";
import type { SelectExercise } from "../../db/types";
import type { ProgressSet } from "../../workout/progress/types";
import type { SegmentDraft } from "../../workout/types";

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).toISOString();
const ex = (p: Partial<SelectExercise> & { id: string; name: string }): SelectExercise =>
  ({ archived: false, progressions: null, level: null, pattern: "other", ...p }) as SelectExercise;
const seg = (p: Partial<SegmentDraft>): SegmentDraft => ({
  kind: "full",
  side: "both",
  reps: null,
  seconds: null,
  loadKg: null,
  bands: [],
  ...p,
});
let n = 0;
const set = (
  exerciseId: string,
  date: string,
  segs: Partial<SegmentDraft>[],
  source: ProgressSet["source"] = "app"
): ProgressSet => ({
  setId: `s${++n}`,
  workoutId: `w-${date}`,
  exerciseId,
  startedAt: date,
  source,
  segments: segs.map(seg),
});

const goal = ex({ id: "fl", name: "Front lever", level: "expert" });
const tuck = ex({
  id: "tuck",
  name: "Tuck lever",
  progressions: JSON.stringify([{ of: "fl", step: 1 }]),
});
const adv = ex({
  id: "adv",
  name: "Advanced tuck",
  progressions: JSON.stringify([{ of: "fl", step: 2 }]),
});
const pull = ex({ id: LIB.pullUp, name: "Pull-up", pattern: "vertical_pull" });
const exercises = [goal, tuck, adv, pull];

const run = (p: Partial<EvaluateInput>) => {
  const input: EvaluateInput = {
    badges: buildCatalogue(exercises),
    sets: [],
    bands: new Map(),
    exercises,
    workouts: [],
    planned: [],
    illness: [],
    now: new Date(2027, 0, 1, 12),
    ...p,
  };
  return new Map(evaluate(input).map(s => [s.badge.id, s]));
};

describe("evaluate", () => {
  it("unlocks a skill on its first working set, with the expert level", () => {
    const s = run({
      sets: [
        set("fl", at(2026, 3, 1), [{ seconds: 2 }]),
        set("fl", at(2026, 4, 1), [{ seconds: 5 }]),
      ],
    }).get("skill-fl")!;
    expect(s).toMatchObject({ unlockedAt: at(2026, 3, 1), progress: 1, label: "" });
    expect(s.badge.level).toBe("expert");
    expect(s.earnedBy?.workoutId).toBe(`w-${at(2026, 3, 1)}`);
  });
  it("shows a locked skill's highest step: step 1 of 2 → 1 / 3", () => {
    const s = run({ sets: [set("tuck", at(2026, 3, 1), [{ seconds: 10 }])] }).get("skill-fl")!;
    expect(s.unlockedAt).toBeNull();
    expect(s.progress).toBeCloseTo(1 / 3);
    expect(s.label).toBe("Tuck lever");
  });
  it("counts a locked step's progress from the steps below it on its ladder", () => {
    const s = run({ sets: [set("tuck", at(2026, 3, 1), [{ seconds: 10 }])] }).get("skill-adv")!;
    expect(s.unlockedAt).toBeNull();
    expect(s.progress).toBeCloseTo(1 / 2);
    expect(s.label).toBe("Tuck lever");
  });
  it("unlocks the steps below a harder step on the same ladder", () => {
    const hard = set("adv", at(2026, 3, 1), [{ seconds: 5 }]);
    const states = run({ sets: [hard] });
    expect(states.get("skill-tuck")).toMatchObject({ unlockedAt: at(2026, 3, 1), progress: 1 });
    expect(states.get("skill-tuck")!.earnedBy?.setId).toBe(hard.setId);
    expect(states.get("skill-fl")!.unlockedAt).toBeNull();
  });
  it("dates a step from its own set or a harder step's, whichever came first", () => {
    const states = run({
      sets: [
        set("fl", at(2026, 3, 1), [{ seconds: 2 }]),
        set("tuck", at(2026, 4, 1), [{ seconds: 10 }]),
      ],
    });
    expect(states.get("skill-tuck")!.unlockedAt).toBe(at(2026, 3, 1));
  });
  it("dates each track step from history", () => {
    const states = run({
      sets: [
        set(LIB.pullUp, at(2026, 1, 1), [{ reps: 3, loadKg: 5 }]),
        set(LIB.pullUp, at(2026, 2, 1), [{ reps: 1, loadKg: 12 }]),
        set(LIB.pullUp, at(2026, 3, 1), [{ reps: 0, loadKg: 25 }]),
      ],
    });
    expect(states.get("pull-up-kg-5")!.unlockedAt).toBe(at(2026, 1, 1));
    expect(states.get("pull-up-kg-10")!.unlockedAt).toBe(at(2026, 2, 1));
    expect(states.get("pull-up-kg-20")!).toMatchObject({
      unlockedAt: null,
      progress: 0.6,
      label: "+12 / +20 kg",
    });
  });
  it("counts log results for tracks", () => {
    const s = run({ sets: [set(LIB.pullUp, at(2026, 1, 1), [{ reps: 5 }], "log")] }).get(
      "pull-up-reps-5"
    )!;
    expect(s.unlockedAt).toBe(at(2026, 1, 1));
  });
  it("counts app and Notion workouts, not log results", () => {
    const workouts = [
      ...Array.from({ length: 9 }, (_, i) => ({
        id: `a${i}`,
        startedAt: at(2026, 1, i + 1),
        source: "app" as const,
        rpe: null,
      })),
      { id: "log", startedAt: at(2026, 1, 20), source: "log" as const, rpe: null },
      { id: "tenth", startedAt: at(2026, 1, 21), source: "notion" as const, rpe: null },
    ];
    expect(run({ workouts }).get("workouts-10")).toMatchObject({
      unlockedAt: at(2026, 1, 21),
      earnedBy: { workoutId: "tenth" },
    });
    expect(run({ workouts: workouts.slice(0, 9) }).get("workouts-10")).toMatchObject({
      progress: 0.9,
      label: "9 / 10",
    });
  });
  it("unlocks a 4-week streak when its 4th week ends, earned by that week's last workout", () => {
    // Mondays 5, 12, 19, 26 Jan 2026
    const planned = [5, 12, 19, 26].map(d => ({
      start: at(2026, 1, d),
      rest: false,
      status: "finished",
    }));
    const workouts = [5, 12, 19, 26, 28].map(d => ({
      id: `w${d}`,
      startedAt: at(2026, 1, d),
      source: "app" as const,
      rpe: null,
    }));
    const s = run({ planned, workouts }).get("no-gap-4")!;
    // The Sunday the 4th week ends, at its last millisecond
    expect(s.unlockedAt).toBe(new Date(new Date(2026, 1, 2).getTime() - 1).toISOString());
    expect(s.earnedBy).toEqual({ workoutId: "w28" });
    expect(run({ planned: planned.slice(0, 3), workouts }).get("no-gap-4")).toMatchObject({
      progress: 0.75,
      label: "3 / 4 wk",
    });
  });
  it("makes a skill Shiny after 21 empty days, not after 20", () => {
    const w = (d: string) => ({ id: `w-${d}`, startedAt: d, source: "app" as const, rpe: null });
    const days = [at(2026, 3, 1), at(2026, 3, 23)];
    const s = run({
      sets: days.map(d => set("fl", d, [{ seconds: 3 }])),
      workouts: days.map(w),
    }).get("skill-fl")!;
    expect(s.shinyAt).toBe(at(2026, 3, 23));
    expect(s.shinyBy?.workoutId).toBe(`w-${at(2026, 3, 23)}`);
    const near = [at(2026, 3, 1), at(2026, 3, 22)];
    expect(
      run({ sets: near.map(d => set("fl", d, [{ seconds: 3 }])), workouts: near.map(w) }).get(
        "skill-fl"
      )!.shinyAt
    ).toBeNull();
  });
  it("makes a track step Shiny only at its own number", () => {
    const sets = [
      set(LIB.pullUp, at(2026, 1, 1), [{ reps: 1, loadKg: 20 }]),
      set(LIB.pullUp, at(2026, 3, 1), [{ reps: 1, loadKg: 10 }]),
    ];
    const states = run({ sets });
    expect(states.get("pull-up-kg-10")!.shinyAt).toBe(at(2026, 3, 1));
    expect(states.get("pull-up-kg-20")!.shinyAt).toBeNull();
  });
  it("never makes a workout count Shiny", () => {
    const workouts = Array.from({ length: 10 }, (_, i) => ({
      id: `a${i}`,
      startedAt: at(2026, 1 + i, 1),
      source: "app" as const,
      rpe: null,
    }));
    expect(run({ workouts }).get("workouts-10")!.shinyAt).toBeNull();
  });
  it("unlocks Honest effort on the 20th rated app workout in a row", () => {
    const rated = (i: number, rpe: number | null) => ({
      id: `r${i}`,
      startedAt: at(2026, 1, 1 + i),
      source: "app" as const,
      rpe,
    });
    const workouts = [
      rated(0, 7),
      rated(1, null),
      ...Array.from({ length: 20 }, (_, i) => rated(i + 2, 6)),
    ];
    expect(run({ workouts }).get("honest-effort")).toMatchObject({
      unlockedAt: at(2026, 1, 22),
      earnedBy: { workoutId: "r21" },
    });
    expect(run({ workouts: workouts.slice(0, 12) }).get("honest-effort")).toMatchObject({
      progress: 0.5,
      label: "10 / 20",
    });
  });
});

/** `k` working sets of one workout at local noon */
const sets = (date: string, k: number) =>
  Array.from({ length: k }, () => set(LIB.pullUp, date, [{ reps: 5 }]));
const sick = (date: string) => ({
  startedAt: date,
  status: "sick" as const,
  note: null,
  finishedAt: null,
});

describe("evaluate Deload taken", () => {
  // Mondays from 5 Jan 2026; four weeks of 10 sets, then a week of 5
  const normal = [5, 12, 19, 26].flatMap(d => sets(at(2026, 1, d + 2), 10));
  const light = sets(at(2026, 2, 4), 5);
  it("unlocks when a lighter week with sets ends, earned by its workout", () => {
    expect(run({ sets: [...normal, ...light] }).get("deload-taken")).toMatchObject({
      unlockedAt: new Date(2026, 1, 9, 0, 0, 0, -1).toISOString(),
      earnedBy: { workoutId: `w-${at(2026, 2, 4)}` },
    });
  });
  it("doesn't count a lighter week with a sick day", () => {
    const s = run({ sets: [...normal, ...light], illness: [sick(at(2026, 2, 6))] });
    expect(s.get("deload-taken")!.unlockedAt).toBeNull();
  });
  it("doesn't count an empty week", () => {
    const s = run({ sets: [...normal, ...sets(at(2026, 2, 11), 10)] });
    expect(s.get("deload-taken")!.unlockedAt).toBeNull();
  });
  it("waits for the lighter week to end", () => {
    const s = run({ sets: [...normal, ...light], now: new Date(2026, 1, 6, 12) });
    expect(s.get("deload-taken")!.unlockedAt).toBeNull();
  });
});

describe("evaluate Came back steady", () => {
  const before = [5, 7, 9].flatMap(d => sets(at(2026, 1, d), 10));
  const eased = sets(at(2026, 1, 20), 5);
  it("unlocks 14 days after an eased-in comeback that went fine", () => {
    expect(run({ sets: [...before, ...eased] }).get("came-back-steady")).toMatchObject({
      unlockedAt: at(2026, 2, 3),
      earnedBy: { workoutId: `w-${at(2026, 1, 20)}` },
    });
  });
  it("doesn't count a comeback at full volume", () => {
    const s = run({ sets: [...before, ...sets(at(2026, 1, 20), 10)] });
    expect(s.get("came-back-steady")!.unlockedAt).toBeNull();
  });
  it("doesn't count a comeback followed by pain 6+ within 14 days", () => {
    const s = run({
      sets: [...before, ...eased],
      pain: [
        {
          date: "2026-01-25",
          kind: "joint",
          part: "elbow",
          side: "left",
          score: 6,
          reason: null,
          workoutId: "x",
          exerciseId: LIB.pullUp,
        },
      ],
    });
    expect(s.get("came-back-steady")!.unlockedAt).toBeNull();
  });
  it("waits until the 14 days have passed", () => {
    const s = run({ sets: [...before, ...eased], now: new Date(2026, 1, 2, 12) });
    expect(s.get("came-back-steady")!.unlockedAt).toBeNull();
  });
});

describe("evaluate goals", () => {
  const goalRow = {
    id: "g1",
    exerciseId: LIB.pullUp,
    metric: "reps",
    value: 12,
    minReps: null,
    tier: "iron",
    createdAt: at(2026, 6, 1),
    archivedAt: null,
  };
  const pullUp = { ...pull, kind: "reps", loadStyle: "bodyweight" } as SelectExercise;
  const goalRun = (sets: ProgressSet[]) =>
    run({ badges: goalBadges([goalRow], [pullUp]), exercises: [pullUp], sets }).get("goal-g1")!;

  it("doesn't unlock from a set before the goal was made", () => {
    const s = goalRun([set(LIB.pullUp, at(2026, 5, 1), [{ reps: 15 }])]);
    expect(s.unlockedAt).toBeNull();
    expect(s.label).toBe("0 / 12");
  });

  it("unlocks on the first later set that meets it, at that set's time", () => {
    const later = {
      ...set(LIB.pullUp, at(2026, 6, 3), [{ reps: 12 }]),
      completedAt: at(2026, 6, 3),
    };
    const s = goalRun([
      set(LIB.pullUp, at(2026, 5, 1), [{ reps: 15 }]),
      set(LIB.pullUp, at(2026, 6, 2), [{ reps: 10 }]),
      later,
      set(LIB.pullUp, at(2026, 6, 4), [{ reps: 13 }]),
    ]);
    expect(s.unlockedAt).toBe(at(2026, 6, 3));
    expect(s.earnedBy).toEqual({ workoutId: later.workoutId, setId: later.setId });
  });

  it("counts a set confirmed after the goal in a workout started before it", () => {
    const s = goalRun([
      { ...set(LIB.pullUp, at(2026, 5, 31), [{ reps: 12 }]), completedAt: at(2026, 6, 2) },
    ]);
    expect(s.unlockedAt).toBe(at(2026, 6, 2));
  });

  it("counts a logged result from the goal's own day", () => {
    const made = new Date(2026, 5, 1, 14).toISOString();
    const s = run({
      badges: goalBadges([{ ...goalRow, createdAt: made }], [pullUp]),
      exercises: [pullUp],
      sets: [
        set(LIB.pullUp, at(2026, 5, 31), [{ reps: 15 }], "log"),
        set(LIB.pullUp, at(2026, 6, 1), [{ reps: 12 }], "log"),
      ],
    }).get("goal-g1")!;
    expect(s.unlockedAt).toBe(at(2026, 6, 1));
  });

  it("still needs a timed set after the goal on its own day", () => {
    const made = new Date(2026, 5, 1, 14).toISOString();
    const s = run({
      badges: goalBadges([{ ...goalRow, createdAt: made }], [pullUp]),
      exercises: [pullUp],
      sets: [set(LIB.pullUp, at(2026, 6, 1), [{ reps: 12 }])],
    }).get("goal-g1")!;
    expect(s.unlockedAt).toBeNull();
  });

  it("shows progress from later sets only", () => {
    const s = goalRun([
      set(LIB.pullUp, at(2026, 5, 1), [{ reps: 11 }]),
      set(LIB.pullUp, at(2026, 6, 2), [{ reps: 9 }]),
    ]);
    expect(s.progress).toBeCloseTo(0.75);
    expect(s.label).toBe("9 / 12");
  });
});

describe("evaluate a no-band hold goal", () => {
  const lsit = {
    ...ex({ id: "ls", name: "L-sit" }),
    kind: "time",
    loadStyle: "bodyweight",
  } as SelectExercise;
  const goalRow = {
    id: "g2",
    exerciseId: "ls",
    metric: "no_band",
    value: 0,
    minReps: 20,
    tier: "steel",
    createdAt: at(2026, 6, 1),
    archivedAt: null,
  };
  const band = [{ equipmentId: "b", wraps: 1 as const }];
  it("counts band-free seconds after the goal", () => {
    const s = run({
      badges: goalBadges([goalRow], [lsit]),
      exercises: [lsit],
      sets: [
        set("ls", at(2026, 6, 2), [{ seconds: 30, bands: band }]),
        set("ls", at(2026, 6, 3), [{ seconds: 15 }]),
      ],
    }).get("goal-g2")!;
    expect(s.unlockedAt).toBeNull();
    expect(s.label).toBe("15 / 20 s");
    const done = run({
      badges: goalBadges([goalRow], [lsit]),
      exercises: [lsit],
      sets: [set("ls", at(2026, 6, 4), [{ seconds: 21 }])],
    }).get("goal-g2")!;
    expect(done.unlockedAt).toBe(at(2026, 6, 4));
  });
});
