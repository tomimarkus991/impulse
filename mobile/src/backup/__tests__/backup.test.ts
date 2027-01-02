import { describe, expect, it } from "@jest/globals";
import type {
  SelectBodyLog,
  SelectEquipment,
  SelectEvent,
  SelectExercise,
  SelectExerciseGroup,
  SelectExerciseGroupItem,
  SelectFoodLog,
  SelectGoal,
  SelectGuardrailAction,
  SelectLoadPlan,
  SelectLoadPlanEvent,
  SelectMeasurement,
  SelectMeasurementSession,
  SelectPain,
  SelectPreset,
  SelectTemplateItem,
  SelectWaterLog,
  SelectWeighIn,
  SelectWorkout,
  SelectWorkoutExercise,
  SelectWorkoutSet,
  SelectWorkoutSetSegment,
} from "../../db/types";
import { reasonOf } from "../../workout/pain";
import { BackupError, createBackup, emptyWorkoutData, parseBackup } from "../backup";

const event: SelectEvent = {
  id: 7,
  color: "#312e81",
  locked: true,
  start: "2026-10-09T08:00:00.000Z",
  end: "2026-10-09T10:00:00.000Z",
  title: "Push",
  presetId: null,
  trip: false,
  busy: false,
};

const preset: SelectPreset = {
  id: 1,
  title: "Push",
  color: "#312e81",
  locked: false,
  pinned: true,
  position: 1,
  archived: false,
  emoji: null,
};

const now = new Date("2026-10-09T12:00:00.000Z");

describe("createBackup / parseBackup", () => {
  it("round-trips events and presets", () => {
    const backup = createBackup([event], [preset], now);

    expect(parseBackup(JSON.stringify(backup))).toEqual(backup);
  });

  it("keeps a preset's emoji", () => {
    const backup = createBackup([event], [{ ...preset, emoji: "🇪🇪" }], now);

    expect(parseBackup(JSON.stringify(backup)).presets[0].emoji).toBe("🇪🇪");
  });

  it("fills defaults for optional fields", () => {
    const text = JSON.stringify({
      app: "impulse",
      version: 1,
      events: [{ ...event, locked: null }],
      presets: [{ id: 2, title: "Pull", color: "#be6404" }],
    });

    const backup = parseBackup(text);

    expect(backup.events[0].locked).toBe(false);
    expect(backup.presets[0]).toEqual({
      id: 2,
      title: "Pull",
      color: "#be6404",
      locked: false,
      pinned: false,
      position: 0,
      archived: false,
      emoji: null,
    });
  });

  it.each([
    ["not JSON", "{oops"],
    ["another app", JSON.stringify({ app: "other", version: 1, events: [], presets: [] })],
    ["a newer version", JSON.stringify({ app: "impulse", version: 13, events: [], presets: [] })],
    ["missing events", JSON.stringify({ app: "impulse", version: 1, presets: [] })],
    [
      "an event with a bad date",
      JSON.stringify({
        app: "impulse",
        version: 1,
        events: [{ ...event, start: "nope" }],
        presets: [],
      }),
    ],
    [
      "a preset without a title",
      JSON.stringify({
        app: "impulse",
        version: 1,
        events: [],
        presets: [{ id: 1, color: "#000" }],
      }),
    ],
  ])("rejects %s", (_, text) => {
    expect(() => parseBackup(text)).toThrow(BackupError);
  });
});

const workoutRow = {
  id: "w1",
  eventId: 7,
  presetId: 2,
  status: "finished",
  startedAt: "2026-10-09T08:00:00.000Z",
  finishedAt: "2026-10-09T09:10:00.000Z",
  bodyweightKg: 80,
  programLabel: null,
  note: null,
  pausedAt: null,
  pausedMs: 0,
  pauses: "[]",
  source: "app",
  rpe: null,
  readiness: null,
  resumeReadiness: null,
} satisfies SelectWorkout;

const workoutData = {
  equipment: [
    {
      id: "eq1",
      type: "band",
      name: "Gornation heavy",
      brand: "Gornation",
      strength: "heavy",
      color: "#22c55e",
      image: "band-thick",
      assistKg: 10,
      assistKgMax: 15,
      position: 0,
      archived: false,
    } satisfies SelectEquipment,
  ],
  exercises: [
    {
      id: "ex1",
      name: "Pull-up",
      kind: "reps",
      perSide: false,
      loadStyle: "bodyweight",
      pattern: "vertical_pull",
      areas: '["elbow","shoulder"]',
      archived: false,
      image: null,
      video: null,
      muscles: null,
      gluteParts: null,
      equipment: null,
      level: null,
      instructions: null,
      progressions: null,
      loadStepKg: null,
      timeStepSec: null,
      warmups: true,
      warmupExerciseId: null,
      settings: null,
    } satisfies SelectExercise,
  ],
  templateItems: [
    {
      id: "ti1",
      presetId: 2,
      exerciseId: "ex1",
      position: 0,
      section: "main",
      supersetGroup: null,
      sets: 3,
      targetMin: 6,
      targetMax: 8,
      restSec: 180,
      note: null,
      loadKg: 20,
      setLoadsKg: null,
      bands: null,
      targetChangedAt: "2026-12-08T10:00:00.000Z",
      targetHintSeenAt: null,
      stepSeenAt: null,
      timed: false,
      groupId: null,
      groupItemId: null,
    } satisfies SelectTemplateItem,
  ],
  workouts: [workoutRow],
  workoutExercises: [
    {
      id: "we1",
      workoutId: "w1",
      exerciseId: "ex1",
      position: 0,
      section: "main",
      supersetGroup: null,
      plannedSets: 3,
      targetMin: 6,
      targetMax: 8,
      restSec: 180,
      targetLoadKg: 20,
      targetSetLoadsKg: null,
      targetBands: null,
      plannedDrafts: null,
      status: "planned",
      note: null,
      bumpUndone: false,
      warmupPlan: null,
      guardrail: null,
      timed: false,
      rewarm: false,
    } satisfies SelectWorkoutExercise,
  ],
  workoutSets: [
    {
      id: "s1",
      workoutExerciseId: "we1",
      position: 0,
      warmup: false,
      skipped: false,
      completedAt: "2026-10-09T08:20:00.000Z",
      tags: '["hard","pain:elbow"]',
      note: "slow negatives",
      restSec: 150,
      exerciseId: null,
      settings: null,
      reserve: 2,
    } satisfies SelectWorkoutSet,
  ],
  workoutSetSegments: [
    {
      id: "g1",
      workoutSetId: "s1",
      position: 0,
      kind: "full",
      side: "both",
      reps: 8,
      seconds: null,
      loadKg: 14,
      bands: "[]",
      totalKg: 94,
      distanceM: null,
      avgHr: null,
    } satisfies SelectWorkoutSetSegment,
  ],
  pain: [] as SelectPain[],
  goals: [] as SelectGoal[],
  guardrailActions: [] as SelectGuardrailAction[],
  bodyLogs: [] as SelectBodyLog[],
  weighIns: [] as SelectWeighIn[],
  measurementSessions: [] as SelectMeasurementSession[],
  measurements: [] as SelectMeasurement[],
  exerciseGroups: [] as SelectExerciseGroup[],
  exerciseGroupItems: [] as SelectExerciseGroupItem[],
  loadPlans: [] as SelectLoadPlan[],
  loadPlanEvents: [] as SelectLoadPlanEvent[],
  foodLogs: [] as SelectFoodLog[],
  waterLogs: [] as SelectWaterLog[],
};

describe("backup v2", () => {
  it("round-trips all workout tables", () => {
    const backup = createBackup([event], [preset], now, workoutData);

    expect(backup.version).toBe(14);
    expect(parseBackup(JSON.stringify(backup))).toEqual(backup);
  });

  it("reads a v1 file into the v2 shape with empty workout lists", () => {
    const text = JSON.stringify({
      app: "impulse",
      version: 1,
      events: [{ ...event, presetId: undefined, trip: undefined }],
      presets: [{ ...preset, archived: undefined }],
    });

    const backup = parseBackup(text);

    expect(backup.sourceVersion).toBe(1);
    expect(backup.events[0].presetId).toBeNull();
    expect(backup.presets[0].archived).toBe(false);
    // Files from before trips have no flag: the event isn't one
    expect(backup.events[0].trip).toBe(false);
    expect({ ...backup, events: [], presets: [] }).toMatchObject(emptyWorkoutData());
  });

  it.each([
    ["exercises", "exercise 1 has no name", { ...workoutData.exercises[0], name: 5 }],
    [
      "workouts",
      "workout 1 has an invalid startedAt",
      { ...workoutData.workouts[0], startedAt: "x" },
    ],
    [
      "workoutSets",
      "set 1 has no workoutExerciseId",
      { ...workoutData.workoutSets[0], workoutExerciseId: null },
    ],
  ])("rejects bad %s rows", (key, message, row) => {
    const backup = createBackup([event], [preset], now, { ...workoutData, [key]: [row] });

    expect(() => parseBackup(JSON.stringify(backup))).toThrow(new RegExp(message, "i"));
  });

  it("keeps a band's assist range", () => {
    const backup = parseBackup(JSON.stringify(createBackup([event], [preset], now, workoutData)));

    expect(backup.equipment[0]).toMatchObject({ assistKg: 10, assistKgMax: 15 });
  });

  it("reads equipment from older v2 files without assistKgMax as null", () => {
    const { assistKgMax: _, ...oldBand } = workoutData.equipment[0];
    const text = JSON.stringify(
      createBackup([event], [preset], now, {
        ...workoutData,
        equipment: [oldBand as (typeof workoutData.equipment)[number]],
      })
    );

    const band = parseBackup(text).equipment[0];

    expect(band.assistKg).toBe(10);
    expect(band.assistKgMax).toBeNull();
  });

  it("keeps set tags and notes, and reads older sets without them as empty", () => {
    const { tags: _t, note: _n, ...oldSet } = workoutData.workoutSets[0];
    const current = parseBackup(JSON.stringify(createBackup([event], [preset], now, workoutData)))
      .workoutSets[0];
    const old = parseBackup(
      JSON.stringify(
        createBackup([event], [preset], now, {
          ...workoutData,
          workoutSets: [oldSet as (typeof workoutData.workoutSets)[number]],
        })
      )
    ).workoutSets[0];

    expect(current).toMatchObject({ tags: '["hard","pain:elbow"]', note: "slow negatives" });
    expect(old).toMatchObject({ tags: "[]", note: null });
  });

  it("keeps a set's rest, and reads older sets without one as null", () => {
    const { restSec: _r, ...oldSet } = workoutData.workoutSets[0];
    const current = parseBackup(JSON.stringify(createBackup([event], [preset], now, workoutData)))
      .workoutSets[0];
    const old = parseBackup(
      JSON.stringify(
        createBackup([event], [preset], now, {
          ...workoutData,
          workoutSets: [oldSet as (typeof workoutData.workoutSets)[number]],
        })
      )
    ).workoutSets[0];

    expect(current.restSec).toBe(150);
    expect(old.restSec).toBeNull();
  });

  it("keeps a set's reserve, and reads older sets without one as null", () => {
    const { reserve: _r, ...oldSet } = workoutData.workoutSets[0];
    const current = parseBackup(JSON.stringify(createBackup([event], [preset], now, workoutData)))
      .workoutSets[0];
    const old = parseBackup(
      JSON.stringify(
        createBackup([event], [preset], now, {
          ...workoutData,
          workoutSets: [oldSet as (typeof workoutData.workoutSets)[number]],
        })
      )
    ).workoutSets[0];

    expect(current.reserve).toBe(2);
    expect(old.reserve).toBeNull();
  });

  it("keeps a workout's source", () => {
    const notion = { ...workoutData.workouts[0], source: "notion" };
    const backup = createBackup([event], [preset], now, { ...workoutData, workouts: [notion] });

    expect(parseBackup(JSON.stringify(backup)).workouts[0].source).toBe("notion");
  });

  it("reads workouts from files without a source by date: before 2 Dec 2026 as notion", () => {
    const { source: _s, ...base } = workoutData.workouts[0];
    const old = { ...base, id: "old", startedAt: "2026-11-30T08:00:00.000Z" };
    const recent = { ...base, id: "recent", startedAt: "2026-12-03T08:00:00.000Z" };
    const text = JSON.stringify(
      createBackup([event], [preset], now, {
        ...workoutData,
        workouts: [old, recent] as unknown as typeof workoutData.workouts,
      })
    );

    expect(parseBackup(text).workouts.map(w => w.source)).toEqual(["notion", "app"]);
  });

  it("reads rows without timed as false and keeps timed: true", () => {
    const { timed: _t, ...item } = workoutData.templateItems[0] as Record<string, unknown>;
    const { timed: _w, ...exercise } = workoutData.workoutExercises[0] as Record<string, unknown>;
    const text = JSON.stringify(
      createBackup([event], [preset], now, {
        ...workoutData,
        templateItems: [
          item,
          { ...item, id: "t2", timed: true },
        ] as unknown as typeof workoutData.templateItems,
        workoutExercises: [
          exercise,
          { ...exercise, id: "we2", timed: true },
        ] as unknown as typeof workoutData.workoutExercises,
      })
    );
    const parsed = parseBackup(text);

    expect(parsed.templateItems.map(r => r.timed)).toEqual([false, true]);
    expect(parsed.workoutExercises.map(r => r.timed)).toEqual([false, true]);
  });

  it("reads rows from before long pauses without resumeReadiness or rewarm", () => {
    const { resumeReadiness: _r, ...workout } = workoutRow as Record<string, unknown>;
    const { rewarm: _w, ...exercise } = workoutData.workoutExercises[0] as Record<string, unknown>;
    const text = JSON.stringify(
      createBackup([event], [preset], now, {
        ...workoutData,
        workouts: [
          workout,
          { ...workout, id: "w2", resumeReadiness: 2 },
        ] as unknown as typeof workoutData.workouts,
        workoutExercises: [
          exercise,
          { ...exercise, id: "we2", rewarm: true },
        ] as unknown as typeof workoutData.workoutExercises,
      })
    );
    const parsed = parseBackup(text);

    expect(parsed.workouts.map(w => w.resumeReadiness)).toEqual([null, 2]);
    expect(parsed.workoutExercises.map(r => r.rewarm)).toEqual([false, true]);
  });

  it("defaults a workout exercise's bumpUndone to false and keeps true", () => {
    const { bumpUndone: _b, ...without } = workoutData.workoutExercises[0] as Record<
      string,
      unknown
    >;
    const withUndo = { ...without, id: "we2", bumpUndone: true };
    const text = JSON.stringify(
      createBackup([event], [preset], now, {
        ...workoutData,
        workoutExercises: [without, withUndo] as unknown as typeof workoutData.workoutExercises,
      })
    );

    expect(parseBackup(text).workoutExercises.map(r => r.bumpUndone)).toEqual([false, true]);
  });

  it("rejects a v2 file missing a workout list", () => {
    const backup: Record<string, unknown> = {
      ...createBackup([event], [preset], now, workoutData),
    };
    delete backup.workoutSets;

    expect(() => parseBackup(JSON.stringify(backup))).toThrow(BackupError);
  });
});

describe("backup v3", () => {
  it("round-trips check-ins and pain in a v3 backup", () => {
    const data = {
      ...emptyWorkoutData(),
      workouts: [{ ...workoutRow, rpe: 7, readiness: 4 }],
      pain: [
        {
          id: "p1",
          date: "2026-12-04",
          kind: "joint",
          part: "elbow",
          side: "left",
          score: 6,
          setId: null,
          workoutId: "w1",
          note: null,
          reason: null,
          workoutExerciseId: null,
          logId: null,
          digits: null,
        },
        {
          id: "p2",
          date: "2026-12-04",
          kind: "muscle",
          part: "traps",
          side: null,
          score: 0,
          setId: null,
          workoutId: "w1",
          note: null,
          reason: "protect",
          workoutExerciseId: "we1",
          logId: null,
          digits: null,
        },
      ],
    };
    const backup = createBackup([event], [preset], now, data);
    expect(backup.version).toBe(14);
    expect(parseBackup(JSON.stringify(backup))).toEqual(backup);
  });

  it("reads pain rows saved before skip reasons as pain", () => {
    const backup = JSON.parse(
      JSON.stringify(
        createBackup([event], [preset], now, {
          ...emptyWorkoutData(),
          pain: [
            {
              id: "p1",
              date: "2026-12-04",
              kind: "joint",
              part: "elbow",
              side: "left",
              score: 6,
              setId: "s1",
              workoutId: "w1",
              note: null,
              reason: null,
              workoutExerciseId: null,
              logId: null,
              digits: null,
            },
          ],
        })
      )
    );
    delete backup.pain[0].reason;
    delete backup.pain[0].workoutExerciseId;
    const [row] = parseBackup(JSON.stringify(backup)).pain;
    expect(row).toMatchObject({ id: "p1", score: 6, reason: null, workoutExerciseId: null });
    expect(reasonOf(row)).toBe("pain");
  });

  it("reads a v2 backup with no check-ins", () => {
    const v2 = { ...createBackup([event], [preset], now), version: 2 } as Record<string, unknown>;
    delete v2.pain;
    const parsed = parseBackup(JSON.stringify(v2));
    expect(parsed.pain).toEqual([]);
    expect(parsed.sourceVersion).toBe(2);
  });
});

const goalRow: SelectGoal = {
  id: "g1",
  exerciseId: "e1",
  metric: "load",
  value: 30,
  minReps: 3,
  tier: "iron",
  createdAt: "2026-12-07T10:00:00.000Z",
  archivedAt: null,
};

describe("backup v4", () => {
  it("round-trips goals, archived ones included", () => {
    const data = {
      ...emptyWorkoutData(),
      goals: [goalRow, { ...goalRow, id: "g2", archivedAt: "2026-12-08T10:00:00.000Z" }],
    };
    const backup = createBackup([event], [preset], now, data);
    expect(backup.version).toBe(14);
    expect(parseBackup(JSON.stringify(backup))).toEqual(backup);
  });

  it("reads a goal with no minReps", () => {
    const backup = createBackup([event], [preset], now, {
      ...emptyWorkoutData(),
      goals: [{ ...goalRow, metric: "reps", value: 12, minReps: null }],
    });
    const json = JSON.parse(JSON.stringify(backup));
    delete json.goals[0].minReps;
    delete json.goals[0].archivedAt;
    expect(parseBackup(JSON.stringify(json)).goals[0]).toEqual({
      ...goalRow,
      metric: "reps",
      value: 12,
      minReps: null,
    });
  });

  it("reads a v3 backup with its pain and no goals", () => {
    const pain = {
      id: "p1",
      date: "2026-12-04",
      kind: "joint",
      part: "elbow",
      side: null,
      score: 6,
      setId: null,
      workoutId: null,
      note: null,
      reason: null,
      workoutExerciseId: null,
      logId: null,
      digits: null,
    };
    const v3 = {
      ...createBackup([event], [preset], now, { ...emptyWorkoutData(), pain: [pain] }),
      version: 3,
    } as Record<string, unknown>;
    delete v3.goals;
    const parsed = parseBackup(JSON.stringify(v3));
    expect(parsed.goals).toEqual([]);
    expect(parsed.pain).toEqual([pain]);
    expect(parsed.sourceVersion).toBe(3);
  });

  it("rejects a v4 backup without goals", () => {
    const backup = createBackup([event], [preset], now) as Record<string, unknown>;
    delete backup.goals;
    expect(() => parseBackup(JSON.stringify(backup))).toThrow("The backup is missing goals");
  });

  it.each([
    ["an unknown metric", { metric: "speed" }],
    ["a bad date", { createdAt: "soon" }],
  ])("rejects a goal with %s", (_, change) => {
    const backup = createBackup([event], [preset], now, {
      ...emptyWorkoutData(),
      goals: [{ ...goalRow, ...change }],
    });
    expect(() => parseBackup(JSON.stringify(backup))).toThrow(BackupError);
  });

  it("rejects a goal with no exercise", () => {
    const backup = JSON.parse(
      JSON.stringify(
        createBackup([event], [preset], now, { ...emptyWorkoutData(), goals: [goalRow] })
      )
    );
    delete backup.goals[0].exerciseId;
    expect(() => parseBackup(JSON.stringify(backup))).toThrow(BackupError);
  });
});

const actionRow: SelectGuardrailAction = {
  id: "ga1",
  key: "volume:vertical_pull",
  kind: "fix",
  fix: '{"type":"addSet"}',
  level: 1.5,
  createdAt: "2026-12-08T10:00:00.000Z",
  until: null,
  appliedWorkoutId: "w1",
  undoneAt: null,
};

describe("backup v5", () => {
  it("round-trips guardrail actions and a workout exercise's guardrail", () => {
    const data = {
      ...workoutData,
      workoutExercises: [{ ...workoutData.workoutExercises[0], guardrail: '{"key":"k"}' }],
      guardrailActions: [
        actionRow,
        {
          ...actionRow,
          id: "ga2",
          kind: "dismiss",
          fix: null,
          until: "2026-12-15T10:00:00.000Z",
          appliedWorkoutId: null,
          undoneAt: "2026-12-09T10:00:00.000Z",
        },
      ],
    };
    const backup = createBackup([event], [preset], now, data);
    expect(backup.version).toBe(14);
    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed).toEqual(backup);
    expect(parsed.workoutExercises[0].guardrail).toBe('{"key":"k"}');
  });

  it("reads a v4 backup with no guardrail actions and no guardrail", () => {
    const v4 = {
      ...createBackup([event], [preset], now, workoutData),
      version: 4,
    } as Record<string, unknown>;
    delete v4.guardrailActions;
    const parsed = parseBackup(JSON.stringify(v4));
    expect(parsed.guardrailActions).toEqual([]);
    expect(parsed.workoutExercises[0].guardrail).toBeNull();
    expect(parsed.sourceVersion).toBe(4);
  });

  it("rejects a v5 backup without guardrail actions", () => {
    const backup = createBackup([event], [preset], now) as Record<string, unknown>;
    delete backup.guardrailActions;
    expect(() => parseBackup(JSON.stringify(backup))).toThrow(
      "The backup is missing guardrailActions"
    );
  });

  it.each([
    ["a bad date", { createdAt: "soon" }],
    ["no key", { key: undefined }],
    ["an unknown kind", { kind: "nuke" }],
  ])("rejects a guardrail action with %s", (_, change) => {
    const backup = createBackup([event], [preset], now, {
      ...emptyWorkoutData(),
      guardrailActions: [{ ...actionRow, ...change } as SelectGuardrailAction],
    });
    expect(() => parseBackup(JSON.stringify(backup))).toThrow(BackupError);
  });
});

const logRow: SelectBodyLog = {
  id: "bl1",
  date: "2026-12-08",
  kind: "pain",
  cause: "lifting",
  note: null,
  status: "ongoing",
  lasted: null,
  goneOn: null,
  massageType: null,
  intensity: null,
  severity: null,
};
const logPain = {
  id: "p1",
  date: "2026-12-08",
  kind: "joint",
  part: "elbow",
  side: "left",
  score: 6,
  setId: null,
  workoutId: null,
  note: null,
  reason: null,
  workoutExerciseId: null,
  logId: "bl1",
  digits: null,
};

describe("backup v6", () => {
  it("round-trips a body log and its pain row's logId", () => {
    const data = {
      ...emptyWorkoutData(),
      bodyLogs: [
        logRow,
        {
          ...logRow,
          id: "bl2",
          kind: "off",
          status: "gone",
          lasted: "hours",
          goneOn: "2026-12-09",
        },
      ],
      pain: [logPain],
    };
    const backup = createBackup([event], [preset], now, data);
    expect(backup.version).toBe(14);
    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed).toEqual(backup);
    expect(parsed.pain[0].logId).toBe("bl1");
  });

  it("round-trips a fingers row's digits and reads an older row without them as null", () => {
    const thumb = { ...logPain, part: "fingers", digits: '["thumb"]' };
    const backup = createBackup([event], [preset], now, { ...emptyWorkoutData(), pain: [thumb] });
    expect(parseBackup(JSON.stringify(backup)).pain[0].digits).toBe('["thumb"]');
    const older = JSON.parse(JSON.stringify(backup));
    delete older.pain[0].digits;
    expect(parseBackup(JSON.stringify(older)).pain[0].digits).toBeNull();
  });

  it("reads a v5 backup with no body logs and no logId", () => {
    const v5 = JSON.parse(
      JSON.stringify({
        ...createBackup([event], [preset], now, { ...emptyWorkoutData(), pain: [logPain] }),
        version: 5,
      })
    );
    delete v5.bodyLogs;
    delete v5.pain[0].logId;
    const parsed = parseBackup(JSON.stringify(v5));
    expect(parsed.bodyLogs).toEqual([]);
    expect(parsed.pain[0].logId).toBeNull();
    expect(parsed.sourceVersion).toBe(5);
  });

  it("rejects a v6 backup without body logs", () => {
    const backup = createBackup([event], [preset], now) as Record<string, unknown>;
    delete backup.bodyLogs;
    expect(() => parseBackup(JSON.stringify(backup))).toThrow("The backup is missing bodyLogs");
  });

  it.each([
    ["no date", { date: undefined }],
    ["an unknown kind", { kind: "nuke" }],
    ["an unknown status", { status: "later" }],
  ])("rejects a body log with %s", (_, change) => {
    const backup = createBackup([event], [preset], now, {
      ...emptyWorkoutData(),
      bodyLogs: [{ ...logRow, ...change } as SelectBodyLog],
    });
    expect(() => parseBackup(JSON.stringify(backup))).toThrow(BackupError);
  });
});

describe("backup v7", () => {
  const massage: SelectBodyLog = {
    ...logRow,
    id: "bl3",
    kind: "massage",
    cause: null,
    status: "gone",
    massageType: "deep_tissue",
    intensity: 4,
  };
  const massaged = {
    ...logPain,
    id: "p3",
    kind: "muscle",
    part: "traps",
    side: null,
    score: 0,
    reason: "massage",
    logId: "bl3",
  };

  it("round-trips a massage log with its type, intensity and massaged areas", () => {
    const backup = createBackup([event], [preset], now, {
      ...emptyWorkoutData(),
      bodyLogs: [logRow, massage],
      pain: [logPain, massaged],
    });
    expect(backup.version).toBe(14);
    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed).toEqual(backup);
    expect(parsed.bodyLogs[1]).toMatchObject({ massageType: "deep_tissue", intensity: 4 });
    expect(parsed.pain[1].reason).toBe("massage");
  });

  it("reads a v6 body log without type and intensity as null", () => {
    const v6 = JSON.parse(
      JSON.stringify({
        ...createBackup([event], [preset], now, { ...emptyWorkoutData(), bodyLogs: [logRow] }),
        version: 6,
      })
    );
    delete v6.bodyLogs[0].massageType;
    delete v6.bodyLogs[0].intensity;
    const parsed = parseBackup(JSON.stringify(v6));
    expect(parsed.bodyLogs[0]).toEqual(logRow);
    expect(parsed.sourceVersion).toBe(6);
  });

  it.each([
    ["an unknown massage type", { massageType: "hot_stone" }],
    ["an intensity out of range", { intensity: 9 }],
  ])("rejects a massage log with %s", (_, change) => {
    const backup = createBackup([event], [preset], now, {
      ...emptyWorkoutData(),
      bodyLogs: [{ ...massage, ...change } as SelectBodyLog],
    });
    expect(() => parseBackup(JSON.stringify(backup))).toThrow(BackupError);
  });
});

describe("backup v8", () => {
  const unwell: SelectBodyLog = {
    ...logRow,
    id: "bl4",
    kind: "unwell",
    cause: null,
    severity: "coming_down",
  };

  it("round-trips an Unwell log with its severity and no spots", () => {
    const backup = createBackup([event], [preset], now, {
      ...emptyWorkoutData(),
      bodyLogs: [logRow, unwell],
      pain: [logPain],
    });
    expect(backup.version).toBe(14);
    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed).toEqual(backup);
    expect(parsed.bodyLogs[1]).toMatchObject({ kind: "unwell", severity: "coming_down" });
  });

  it("reads a v7 body log without severity as null", () => {
    const v7 = JSON.parse(
      JSON.stringify({
        ...createBackup([event], [preset], now, { ...emptyWorkoutData(), bodyLogs: [logRow] }),
        version: 7,
      })
    );
    delete v7.bodyLogs[0].severity;
    const parsed = parseBackup(JSON.stringify(v7));
    expect(parsed.bodyLogs[0]).toEqual(logRow);
    expect(parsed.sourceVersion).toBe(7);
  });

  it("rejects an unknown severity", () => {
    const backup = createBackup([event], [preset], now, {
      ...emptyWorkoutData(),
      bodyLogs: [{ ...unwell, severity: "dying" }],
    });
    expect(() => parseBackup(JSON.stringify(backup))).toThrow(BackupError);
  });
});

describe("backup v9", () => {
  const weighIn: SelectWeighIn = {
    id: "w1",
    at: "2026-12-14T07:12:00.000Z",
    kg: 78.2,
    source: "session",
    measurementSessionId: "ms1",
  };
  const session: SelectMeasurementSession = {
    id: "ms1",
    at: "2026-12-14T07:10:00.000Z",
    pumped: true,
    hoursSinceWorkout: 5.5,
    note: null,
  };
  const girth: SelectMeasurement = {
    id: "m1",
    sessionId: "ms1",
    site: "upperArmFlexed",
    side: "left",
    cm: 38.5,
    cm2: 38.9,
  };
  const withData = (data: Partial<ReturnType<typeof emptyWorkoutData>>) =>
    createBackup([event], [preset], now, { ...emptyWorkoutData(), ...data });

  it("round-trips weigh-ins, measurement sessions and measurements", () => {
    const backup = withData({
      weighIns: [weighIn],
      measurementSessions: [session],
      measurements: [girth],
    });
    expect(backup.version).toBe(14);
    expect(parseBackup(JSON.stringify(backup))).toEqual(backup);
  });

  it("reads a v8 file with the measurement lists empty", () => {
    const v8 = JSON.parse(JSON.stringify({ ...withData({}), version: 8 }));
    delete v8.weighIns;
    delete v8.measurementSessions;
    delete v8.measurements;
    const parsed = parseBackup(JSON.stringify(v8));
    expect(parsed.weighIns).toEqual([]);
    expect(parsed.measurementSessions).toEqual([]);
    expect(parsed.measurements).toEqual([]);
    expect(parsed.sourceVersion).toBe(8);
  });

  it.each(["weighIns", "measurementSessions", "measurements"])(
    "rejects a v9 backup without %s",
    key => {
      const backup = withData({}) as Record<string, unknown>;
      delete backup[key];
      expect(() => parseBackup(JSON.stringify(backup))).toThrow(`The backup is missing ${key}`);
    }
  );

  it.each([
    ["a bad source", { weighIns: [{ ...weighIn, source: "scale" }] }],
    ["kg under 20", { weighIns: [{ ...weighIn, kg: 19.9 }] }],
    ["kg over 300", { weighIns: [{ ...weighIn, kg: 300.1 }] }],
    ["an unknown site", { measurements: [{ ...girth, site: "ear" }] }],
    ["an unknown side", { measurements: [{ ...girth, side: "both" }] }],
    ["cm under 5", { measurements: [{ ...girth, cm: 4.9 }] }],
    ["cm over 250", { measurements: [{ ...girth, cm: 250.1 }] }],
    ["cm2 over 250", { measurements: [{ ...girth, cm2: 251 }] }],
  ])("rejects a row with %s", (_, data) => {
    expect(() => parseBackup(JSON.stringify(withData(data)))).toThrow(BackupError);
  });
});

describe("backup v10", () => {
  const group: SelectExerciseGroup = {
    id: "g1",
    name: "Physio",
    section: "accessory",
    createdAt: "2026-12-18T08:00:00.000Z",
  };
  const groupItem: SelectExerciseGroupItem = {
    id: "gi1",
    groupId: "g1",
    exerciseId: "ex1",
    position: 0,
    sets: 2,
    targetMin: 10,
    targetMax: 12,
    restSec: 30,
    note: "slow",
    supersetGroup: null,
    timed: false,
  };
  const withGroups = () =>
    createBackup([event], [preset], now, {
      ...workoutData,
      templateItems: [{ ...workoutData.templateItems[0], groupId: "g1", groupItemId: "gi1" }],
      exerciseGroups: [group],
      exerciseGroupItems: [groupItem],
    });

  it("round-trips exercise groups and the routine rows' links", () => {
    const backup = withGroups();
    expect(backup.version).toBe(14);
    expect(parseBackup(JSON.stringify(backup))).toEqual(backup);
  });

  it("reads a v9 file with no groups, its routine rows plain", () => {
    const v9 = JSON.parse(
      JSON.stringify({ ...createBackup([event], [preset], now, workoutData), version: 9 })
    );
    delete v9.exerciseGroups;
    delete v9.exerciseGroupItems;
    for (const item of v9.templateItems) {
      delete item.groupId;
      delete item.groupItemId;
    }
    const parsed = parseBackup(JSON.stringify(v9));
    expect(parsed.sourceVersion).toBe(9);
    expect(parsed.exerciseGroups).toEqual([]);
    expect(parsed.exerciseGroupItems).toEqual([]);
    expect(parsed.templateItems[0]).toMatchObject({ groupId: null, groupItemId: null });
  });

  it.each(["exerciseGroups", "exerciseGroupItems"])("rejects a v10 backup without %s", key => {
    const backup = withGroups() as Record<string, unknown>;
    delete backup[key];
    expect(() => parseBackup(JSON.stringify(backup))).toThrow(`The backup is missing ${key}`);
  });

  it("rejects a group in an unknown section", () => {
    const backup = { ...withGroups(), exerciseGroups: [{ ...group, section: "cooldown" }] };
    expect(() => parseBackup(JSON.stringify(backup))).toThrow(BackupError);
  });
});

describe("backup v11", () => {
  const settings =
    '[{"id":"notch","name":"Notch","type":"number","unit":"notch","step":1,"harder":"higher"}]';
  const withSettings = () => {
    const data = {
      ...workoutData,
      exercises: workoutData.exercises.map(e => ({ ...e, settings })),
      workoutSets: workoutData.workoutSets.map(s => ({ ...s, settings: '{"notch":8}' })),
    };
    return createBackup([event], [preset], now, data);
  };

  it("round-trips exercise and set settings", () => {
    const parsed = parseBackup(JSON.stringify(withSettings()));
    expect(parsed.exercises[0].settings).toBe(settings);
    expect(parsed.workoutSets[0].settings).toBe('{"notch":8}');
  });

  it("reads a v10 backup's exercises and sets with no settings", () => {
    const v10 = JSON.parse(
      JSON.stringify({ ...createBackup([event], [preset], now, workoutData), version: 10 })
    );
    for (const e of v10.exercises) delete e.settings;
    for (const s of v10.workoutSets) delete s.settings;
    const parsed = parseBackup(JSON.stringify(v10));
    expect(parsed.sourceVersion).toBe(10);
    expect(parsed.exercises[0].settings).toBeNull();
    expect(parsed.workoutSets[0].settings).toBeNull();
  });
});

describe("backup v12", () => {
  const plan: SelectLoadPlan = {
    id: "lp1",
    exerciseId: "ex1",
    loadKg: 20,
    targetKg: 32,
    stepKg: 2,
    weeksPerStep: 2,
    loadSince: "2026-12-22",
    createdAt: "2026-12-22T09:00:00.000Z",
    archivedAt: null,
  };
  const planEvent: SelectLoadPlanEvent = {
    id: "le1",
    exerciseId: "ex1",
    planId: "lp1",
    date: "2026-12-22",
    kind: "started",
    loadKg: 20,
    offer: null,
  };
  const dismissal: SelectLoadPlanEvent = {
    id: "le2",
    exerciseId: "ex2",
    planId: null,
    date: "2026-12-20",
    kind: "offer_dismissed",
    loadKg: null,
    offer: "pain",
  };
  const withPlans = () =>
    createBackup([event], [preset], now, {
      ...workoutData,
      loadPlans: [plan],
      loadPlanEvents: [planEvent, dismissal],
    });

  it("round-trips load plans and their events", () => {
    const backup = withPlans();
    expect(backup.version).toBe(14);
    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed).toEqual(backup);
    expect(parsed.loadPlans).toEqual([plan]);
    expect(parsed.loadPlanEvents).toEqual([planEvent, dismissal]);
  });

  it("reads a v11 backup with no load plans", () => {
    const v11 = JSON.parse(
      JSON.stringify({ ...createBackup([event], [preset], now, workoutData), version: 11 })
    );
    delete v11.loadPlans;
    delete v11.loadPlanEvents;
    const parsed = parseBackup(JSON.stringify(v11));
    expect(parsed.sourceVersion).toBe(11);
    expect(parsed.loadPlans).toEqual([]);
    expect(parsed.loadPlanEvents).toEqual([]);
  });

  it.each(["loadPlans", "loadPlanEvents"])("rejects a v12 backup without %s", key => {
    const backup = withPlans() as Record<string, unknown>;
    delete backup[key];
    expect(() => parseBackup(JSON.stringify(backup))).toThrow(`The backup is missing ${key}`);
  });

  it.each([
    ["no load", { loadPlans: [{ ...plan, loadKg: undefined }] }],
    ["no load since", { loadPlans: [{ ...plan, loadSince: undefined }] }],
    ["an event with an unknown kind", { loadPlanEvents: [{ ...planEvent, kind: "jumped" }] }],
    ["an event with no date", { loadPlanEvents: [{ ...planEvent, date: undefined }] }],
  ])("rejects a plan with %s", (_, change) => {
    const backup = { ...withPlans(), ...change };
    expect(() => parseBackup(JSON.stringify(backup))).toThrow(BackupError);
  });
});

describe("backup v13", () => {
  const food: SelectFoodLog = {
    id: "f1",
    at: "2027-01-02T12:30:00.000Z",
    meal: "lunch",
    description: "Chicken, rice and salad",
    kcal: 640,
    protein: 45,
    carbs: 70,
    fat: 18.5,
    source: "chatgpt",
  };
  const withFood = () => createBackup([event], [preset], now, { ...workoutData, foodLogs: [food] });

  it("round-trips food logs", () => {
    const backup = withFood();
    expect(backup.version).toBe(14);
    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed).toEqual(backup);
    expect(parsed.foodLogs).toEqual([food]);
  });

  it("reads a v12 backup with no food logs", () => {
    const v12 = JSON.parse(
      JSON.stringify({ ...createBackup([event], [preset], now, workoutData), version: 12 })
    );
    delete v12.foodLogs;
    const parsed = parseBackup(JSON.stringify(v12));
    expect(parsed.sourceVersion).toBe(12);
    expect(parsed.foodLogs).toEqual([]);
  });

  it("rejects a v13 backup without foodLogs", () => {
    const backup = withFood() as Record<string, unknown>;
    delete backup.foodLogs;
    expect(() => parseBackup(JSON.stringify(backup))).toThrow("The backup is missing foodLogs");
  });

  it.each([
    ["an unknown meal", { ...food, meal: "brunch" }],
    ["an unknown source", { ...food, source: "copilot" }],
    ["no kcal", { ...food, kcal: undefined }],
    ["no date", { ...food, at: "yesterday" }],
  ])("rejects a food log with %s", (_, row) => {
    const backup = { ...withFood(), foodLogs: [row] };
    expect(() => parseBackup(JSON.stringify(backup))).toThrow(BackupError);
  });
});

describe("backup v14", () => {
  const water: SelectWaterLog = {
    id: "w1",
    at: "2027-01-02T09:15:00.000Z",
    ml: 250,
    source: "app",
  };
  const withWater = () =>
    createBackup([event], [preset], now, { ...workoutData, waterLogs: [water] });

  it("round-trips water logs", () => {
    const backup = withWater();
    expect(backup.version).toBe(14);
    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed).toEqual(backup);
    expect(parsed.waterLogs).toEqual([water]);
  });

  it("reads a v13 backup with no water logs", () => {
    const v13 = JSON.parse(
      JSON.stringify({ ...createBackup([event], [preset], now, workoutData), version: 13 })
    );
    delete v13.waterLogs;
    const parsed = parseBackup(JSON.stringify(v13));
    expect(parsed.sourceVersion).toBe(13);
    expect(parsed.waterLogs).toEqual([]);
  });

  it("rejects a v14 backup without waterLogs", () => {
    const backup = withWater() as Record<string, unknown>;
    delete backup.waterLogs;
    expect(() => parseBackup(JSON.stringify(backup))).toThrow("The backup is missing waterLogs");
  });

  it.each([
    ["no ml", { ...water, ml: undefined }],
    ["no date", { ...water, at: "this morning" }],
  ])("rejects a water log with %s", (_, row) => {
    const backup = { ...withWater(), waterLogs: [row] };
    expect(() => parseBackup(JSON.stringify(backup))).toThrow(BackupError);
  });
});
