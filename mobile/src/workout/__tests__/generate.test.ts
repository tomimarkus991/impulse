import { describe, expect, it } from "@jest/globals";
import seed from "../../db/seed/exercises.json";
import type { PainRow } from "../guardrails/types";
import type { ProgressSet } from "../progress/types";
import {
  activeSpots,
  addLeftOut,
  exerciseCount,
  generateWorkout,
  isGripHeavy,
  needsGear,
  pickGroups,
  typedMinutes,
  rowLine,
  ruledOutGroups,
  swapRow,
  workoutSubtitle,
  workoutTitle,
  type GenExercise,
  type GenInput,
} from "../generate";

const NOW = new Date(2027, 0, 2, 10);

/** A real library exercise by name, so the rules are tested on the data they run on */
const lib = (name: string): GenExercise => {
  const e = seed.find(x => x.name === name);
  if (!e) throw new Error(`No library exercise ${name}`);
  return {
    id: e.id,
    name: e.name,
    pattern: e.pattern,
    kind: e.kind as GenExercise["kind"],
    loadStyle: e.loadStyle,
    areas: e.areas,
    muscles: e.muscles,
    equipment: e.equipment,
    level: e.level as GenExercise["level"],
    priority: e.priority ?? null,
    library: true,
  };
};

const own = (id: string, pattern: string, extra: Partial<GenExercise> = {}): GenExercise => ({
  id,
  name: id,
  pattern,
  kind: "reps",
  loadStyle: "bodyweight",
  areas: [],
  muscles: { primary: [], secondary: [] },
  equipment: null,
  level: null,
  priority: null,
  library: true,
  ...extra,
});

const set = (
  exerciseId: string,
  startedAt: string,
  value: { reps?: number; seconds?: number } = { reps: 10 },
  workoutId = startedAt
): ProgressSet => ({
  setId: `${exerciseId}${startedAt}${Math.random()}`,
  workoutId,
  exerciseId,
  startedAt,
  source: "app",
  segments: [
    {
      kind: "full",
      side: "both",
      reps: value.reps ?? null,
      seconds: value.seconds ?? null,
      loadKg: null,
      bands: [],
    },
  ],
});

const pain = (part: string, kind: "joint" | "muscle", extra: Partial<PainRow> = {}): PainRow => ({
  date: "2027-01-01",
  kind,
  part,
  side: "right",
  score: 4,
  reason: null,
  workoutId: null,
  exerciseId: null,
  ...extra,
});

const NAMES = [
  "Pull-up",
  "Chin-up",
  "Dead hang",
  "Hanging leg raise",
  "Dumbbell row",
  "Farmer's Walk",
  "Bodyweight Squat",
  "Pistol squat",
  "Dip",
  "Push-up on parallettes",
  "Push-up",
  "Plank",
  "Hollow body hold",
];
const LIBRARY = NAMES.map(lib);
const id = (name: string) => LIBRARY.find(e => e.name === name)!.id;

const base = (extra: Partial<GenInput> = {}): GenInput => ({
  minutes: 45,
  groups: ["core", "legs", "push", "pull"],
  exercises: LIBRARY,
  sets: [],
  spots: [],
  goEasy: true,
  now: NOW,
  ...extra,
});

const thumb = activeSpots([pain("fingers", "joint")], NOW);

describe("isGripHeavy", () => {
  it("counts pulls, hangs and carries as grip work", () => {
    for (const n of [
      "Pull-up",
      "Dead hang",
      "Hanging leg raise",
      "Dumbbell row",
      "Farmer's Walk",
      "Trap Bar Deadlift",
    ])
      expect([n, isGripHeavy(lib(n))]).toEqual([n, true]);
  });
  it("leaves squats, dips, push-ups and core holds alone", () => {
    // A barbell squat rests the bar on the back
    for (const n of [
      "Bodyweight Squat",
      "Squat",
      "Dip",
      "Push-up on parallettes",
      "Plank",
      "Hollow body hold",
    ])
      expect([n, isGripHeavy(lib(n))]).toEqual([n, false]);
  });
});

describe("activeSpots", () => {
  it("keeps pain from the last 7 days and ongoing logs", () => {
    const spots = activeSpots(
      [
        pain("fingers", "joint", { date: "2026-12-27" }),
        pain("knee", "joint", { date: "2026-12-20" }),
        pain("elbow", "joint", { date: "2026-11-01", ongoing: true }),
      ],
      NOW
    );
    expect(spots.map(s => s.part).sort()).toEqual(["elbow", "fingers"]);
  });
  it("skips protect and off spots, gone logs, zero scores and the future", () => {
    expect(
      activeSpots(
        [
          pain("fingers", "joint", { reason: "protect", score: 0 }),
          pain("knee", "joint", { gone: true }),
          pain("elbow", "joint", { score: 0 }),
          pain("wrist", "joint", { date: "2027-01-05" }),
          pain("shoulders", "muscle", { reason: "massage" }),
        ],
        NOW
      )
    ).toEqual([]);
  });
  it("names one spot per region with the highest score", () => {
    const spots = activeSpots(
      [
        pain("fingers", "joint", { score: 2 }),
        pain("fingers", "joint", { score: 5, date: "2027-01-02" }),
      ],
      NOW
    );
    expect(spots).toEqual([{ kind: "joint", part: "fingers", side: "right", score: 5 }]);
  });
});

describe("exerciseCount", () => {
  it("fits the length", () => {
    expect(exerciseCount(20, 7 * 60)).toBe(3);
    expect(exerciseCount(30, 7 * 60)).toBe(4);
    expect(exerciseCount(45, 7 * 60)).toBe(5);
    expect(exerciseCount(60, 7 * 60)).toBe(7);
    // Longer exercises: fewer fit in an hour
    expect(exerciseCount(60, 9.5 * 60)).toBe(6);
  });
  it("fits a longer length the user typed, up to 10 exercises", () => {
    expect(exerciseCount(75, 7 * 60)).toBe(8);
    expect(exerciseCount(90, 7 * 60)).toBe(10);
    expect(exerciseCount(180, 7 * 60)).toBe(10);
  });
});

describe("typedMinutes", () => {
  it("reads a typed length, kept between 10 and 180 minutes", () => {
    expect(typedMinutes("90")).toBe(90);
    expect(typedMinutes("5")).toBe(10);
    expect(typedMinutes("400")).toBe(180);
    expect(typedMinutes("")).toBeNull();
    expect(typedMinutes("abc")).toBeNull();
  });
});

describe("pickGroups", () => {
  it("clears the others when Full body is picked, and Full body when another is", () => {
    expect(pickGroups(["core", "legs"], "full")).toEqual(["full"]);
    expect(pickGroups(["full"], "push")).toEqual(["push"]);
    expect(pickGroups(["core", "legs"], "legs")).toEqual(["core"]);
  });
});

describe("generateWorkout", () => {
  it("makes a 45 min workout of 5 spread over the groups", () => {
    const w = generateWorkout(base());
    expect(w.rows).toHaveLength(5);
    const groups = w.rows.map(r => r.group);
    for (const g of ["core", "legs", "push", "pull"]) expect(groups).toContain(g);
  });

  it("leaves out pull-ups and hangs for a thumb, keeping squats, dips and core holds", () => {
    const w = generateWorkout(base({ spots: thumb, minutes: 60 }));
    const picked = w.rows.map(r => r.name);
    for (const n of ["Pull-up", "Chin-up", "Dead hang", "Hanging leg raise", "Dumbbell row"])
      expect(picked).not.toContain(n);
    expect(picked).toEqual(expect.arrayContaining(["Bodyweight Squat", "Dip", "Plank"]));
    expect(w.rows.some(r => r.group === "pull")).toBe(false);
    // What it left out, for the "Left out" box
    expect(w.leftOut.map(l => l.row.name)).toEqual(expect.arrayContaining(["Pull-up"]));
    expect(w.leftOut.length).toBeLessThanOrEqual(4);
    expect(w.grip).toBe(true);
  });

  it("picks exercises nearest the user's level first", () => {
    const exercises = [
      own("easy", "core", { level: "beginner" }),
      own("middle", "core", { level: "intermediate" }),
      own("hard", "core", { level: "expert" }),
    ];
    const first = (level: GenInput["level"]) =>
      generateWorkout(base({ exercises, groups: ["core"], minutes: 20, level })).rows[0].id;
    expect(first("new")).toBe("easy");
    expect(first("advanced")).toBe("hard");
  });

  it("includes everything with the switch off", () => {
    const w = generateWorkout(base({ spots: thumb, goEasy: false }));
    expect(w.rows.some(r => r.group === "pull")).toBe(true);
    expect(w.leftOut).toEqual([]);
    expect(w.grip).toBe(false);
  });

  it("leaves out what loads a sore knee", () => {
    const knee = activeSpots([pain("knee", "joint")], NOW);
    const w = generateWorkout(base({ spots: knee, groups: ["legs", "core"] }));
    expect(w.rows.map(r => r.name)).not.toContain("Bodyweight Squat");
    expect(w.grip).toBe(false);
  });

  it("prefers exercises with history and rotates away from ones done in the last 2 days", () => {
    const sets = [
      set(id("Pistol squat"), "2026-12-20T10:00:00.000Z"),
      set(id("Bodyweight Squat"), "2027-01-01T10:00:00.000Z"),
    ];
    const w = generateWorkout(base({ sets, groups: ["legs"], minutes: 20 }));
    expect(w.rows[0].name).toBe("Pistol squat");
    expect(w.rows.at(-1)!.name).toBe("Bodyweight Squat");
  });

  it("takes sets and targets from last time, else 3 × 8–10 or 3 × 30 s", () => {
    const squat = id("Bodyweight Squat");
    const sets = [
      set(squat, "2026-12-20T10:00:00.000Z", { reps: 12 }, "a"),
      set(squat, "2026-12-20T10:00:00.000Z", { reps: 15 }, "a"),
      set(squat, "2026-12-20T10:00:00.000Z", { reps: 15 }, "a"),
      set(squat, "2026-12-20T10:00:00.000Z", { reps: 14 }, "a"),
    ];
    const w = generateWorkout(base({ sets }));
    const row = w.rows.find(r => r.id === squat)!;
    expect(row).toMatchObject({ sets: 4, targetMin: 12, targetMax: 15 });
    const plank = generateWorkout(base({ groups: ["core"] })).rows.find(r => r.name === "Plank")!;
    expect(plank).toMatchObject({ sets: 3, targetMin: 30, targetMax: 30 });
    const dip = w.rows.find(r => r.name === "Dip")!;
    expect(dip).toMatchObject({ sets: 3, targetMin: 8, targetMax: 10 });
  });

  it("skips warm-ups, archived exercises and cardio kinds", () => {
    const exercises = [
      own("warm", "core", { warmup: true }),
      own("old", "core", { archived: true }),
      own("run", "core", { kind: "duration" }),
      own("crunch", "core"),
    ];
    const w = generateWorkout(base({ exercises, groups: ["core"], minutes: 20 }));
    expect(w.rows.map(r => r.id)).toEqual(["crunch"]);
  });

  it("respects the gear a home user owns", () => {
    const w = generateWorkout(base({ gear: [], groups: ["pull", "push"], minutes: 60 }));
    const picked = w.rows.map(r => r.name);
    expect(picked).not.toContain("Pull-up");
    expect(picked).not.toContain("Dumbbell row");
    expect(picked).not.toContain("Push-up on parallettes");
    expect(picked).toContain("Push-up");
  });
});

describe("needsGear", () => {
  it("maps library exercises to the home gear they need", () => {
    expect(needsGear(lib("Pull-up"))).toEqual(["bar", "rings"]);
    expect(needsGear(lib("Dumbbell row"))).toEqual(["weights"]);
    expect(needsGear(lib("Push-up on parallettes"))).toEqual(["parallettes"]);
    expect(needsGear(lib("Dip"))).toEqual(["dips", "parallettes", "rings"]);
    expect(needsGear(lib("Push-up"))).toEqual([]);
  });
});

describe("ruledOutGroups", () => {
  it("strikes Pull for a finger injury while the switch is on", () => {
    const out = ruledOutGroups(base({ spots: thumb }));
    expect([...out.keys()]).toEqual(["pull"]);
    expect(out.get("pull")).toBe("Grip-heavy, left out for your fingers");
    expect(ruledOutGroups(base({ spots: thumb, goEasy: false })).size).toBe(0);
  });
});

describe("swapRow and addLeftOut", () => {
  it("swaps a row for the next of its group and cycles back", () => {
    const exercises = [
      lib("Plank"),
      lib("Hollow body hold"),
      own("crunch", "core"),
      own("sit-up", "core"),
    ];
    const w = generateWorkout(base({ exercises, groups: ["core"], minutes: 20 }));
    expect(w.rows).toHaveLength(3);
    const first = w.rows[0];
    const swapped = swapRow(w, 0);
    // The one core exercise not in the workout yet
    expect(swapped.rows[0].id).toBe("sit-up");
    expect(swapped.rows.slice(1)).toEqual(w.rows.slice(1));
    // Past the ones in use, back to the first
    expect(swapRow(swapped, 0).rows[0].id).toBe(first.id);
  });

  it("adds a left-out exercise back and takes it off the list", () => {
    const w = generateWorkout(base({ spots: thumb }));
    const pullUp = w.leftOut.find(l => l.row.name === "Pull-up")!;
    const next = addLeftOut(w, pullUp.row.id);
    expect(next.rows.at(-1)!.name).toBe("Pull-up");
    expect(next.leftOut.some(l => l.row.id === pullUp.row.id)).toBe(false);
  });
});

describe("text", () => {
  it("titles by the groups and length", () => {
    expect(workoutTitle(["core", "legs", "push"], 45)).toBe("Core, legs and push · 45 min");
    expect(workoutTitle(["full"], 30)).toBe("Full body · 30 min");
    expect(workoutTitle(["pull"], 20)).toBe("Pull · 20 min");
  });
  it("says how many and adds the injury tag only when it applies", () => {
    const w = generateWorkout(base({ spots: thumb }));
    expect(workoutSubtitle(w)).toBe(`${w.rows.length} exercises · no grip`);
    expect(workoutSubtitle(generateWorkout(base()))).toBe("5 exercises");
  });
  it("reads a row as group, sets and target", () => {
    const w = generateWorkout(base({ groups: ["core"], minutes: 20 }));
    const plank = w.rows.find(r => r.name === "Plank")!;
    expect(rowLine(plank)).toBe("Core · 3 × 30 s");
    const dip = generateWorkout(base()).rows.find(r => r.name === "Dip")!;
    expect(rowLine(dip)).toBe("Push · 3 × 8–10");
  });
});
