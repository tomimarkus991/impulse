import { beforeEach, describe, expect, it, jest } from "@jest/globals";

type Call = { op: "delete" | "insert" | "update"; table: unknown; rows?: unknown[] };
const calls: Call[] = [];
/** The exercise rows the mocked phone database returns to a select */
const phoneRows: unknown[] = [];

const record = (op: Call["op"], table: unknown) => ({
  run: () => calls.push({ op, table }),
  values: (rows: unknown[]) => {
    calls.push({ op, table, rows });
    return { run: () => {}, onConflictDoNothing: async () => {} };
  },
});

jest.mock("../../../app/_layout", () => {
  const tx = {
    delete: (table: unknown) => record("delete", table),
    insert: (table: unknown) => record("insert", table),
    update: (table: unknown) => ({
      set: (row: unknown) => ({
        where: () => ({ run: () => calls.push({ op: "update", table, rows: [row] }) }),
      }),
    }),
    select: () => ({ from: () => ({ all: () => phoneRows }) }),
  };
  return { db: { ...tx, transaction: (fn: (t: typeof tx) => void) => fn(tx) } };
});
jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));
jest.mock("expo-notifications", () => ({
  cancelScheduledNotificationAsync: jest.fn(async () => {}),
}));
jest.mock("expo-file-system", () => ({}));
jest.mock("expo-document-picker", () => ({}));
jest.mock("../../sync/localSnapshot", () => ({}));
jest.mock("../../sync/upload", () => ({ markDataChanged: jest.fn() }));
jest.mock("../../db/bodyLog", () => ({ notifyBodyLogChange: jest.fn() }));

import * as Notifications from "expo-notifications";
import { notifyBodyLogChange } from "../../db/bodyLog";
import { markDataChanged } from "../../sync/upload";
import {
  bodyLogTable,
  eventsTable,
  exerciseGroupItemTable,
  exerciseGroupTable,
  exercisesTable,
  foodLogTable,
  goalTable,
  guardrailActionTable,
  loadPlanEventTable,
  loadPlanTable,
  presetsTable,
  waterLogTable,
  weighInTable,
  workoutSetSegmentsTable,
  painTable,
} from "../../db/schema";
import seed from "../../db/seed/exercises.json";
import { planSeed, seedExercises } from "../../db/seed/seedExercises";
import { Storage } from "../../test/kvStoreMock";
import { REST_TIMER_KEY } from "../../workout/restTimerStore";
import { createBackup, emptyWorkoutData, parseBackup } from "../backup";
import { restoreBackup } from "../fileBackup";

const now = new Date("2026-10-09T12:00:00.000Z");
const v1 = parseBackup(JSON.stringify({ app: "impulse", version: 1, events: [], presets: [] }));
const exerciseInserts = () => calls.filter(c => c.op === "insert" && c.table === exercisesTable);
const insertedRows = () => exerciseInserts().flatMap(c => c.rows ?? []);

beforeEach(() => {
  calls.length = 0;
  phoneRows.length = 0;
  Storage.clearSync();
  jest.mocked(Notifications.cancelScheduledNotificationAsync).mockClear();
});

describe("seedExercises", () => {
  it("inserts the whole library once", async () => {
    await seedExercises();
    const first = exerciseInserts().length;
    await seedExercises();

    expect(exerciseInserts()).toHaveLength(first);
    expect(insertedRows()).toHaveLength(seed.length);
  });

  it("re-inserts when forced", async () => {
    await seedExercises();
    await seedExercises({ force: true });

    expect(insertedRows()).toHaveLength(seed.length * 2);
  });

  it("gives a phone seeded before ids were tracked only the newer batches", async () => {
    Storage.setItemSync("exercises.seeded", "1");
    await seedExercises();

    expect(insertedRows()).toHaveLength(seed.filter(e => e.batch > 1).length);
  });

  it("keeps library-only fields out of the phone's rows", async () => {
    await seedExercises();
    const row = exerciseInserts()[0].rows?.[0] as Record<string, unknown>;

    expect(row).not.toHaveProperty("batch");
    expect(row).not.toHaveProperty("priority");
    expect(row).not.toHaveProperty("muscles");
    expect(row).not.toHaveProperty("instructions");
    expect(typeof row.areas).toBe("string");
  });

  it("brings a renamed library exercise up to date on the phone", async () => {
    const e = seed[0];
    phoneRows.push({
      id: e.id,
      name: "Old name",
      kind: e.kind,
      perSide: e.perSide,
      loadStyle: e.loadStyle,
      pattern: e.pattern,
      areas: JSON.stringify(e.areas),
    });
    // Every library exercise already received, so only the update can signal a change
    Storage.setItemSync("exercises.seededIds", JSON.stringify(seed.map(x => x.id)));
    jest.mocked(markDataChanged).mockClear();
    await seedExercises();
    const updates = calls.filter(c => c.op === "update" && c.table === exercisesTable);

    expect(updates).toHaveLength(1);
    expect(updates[0].rows?.[0]).toMatchObject({ name: e.name });
    expect(markDataChanged).toHaveBeenCalled();
  });
});

describe("planSeed", () => {
  const library = [
    { id: "a", batch: 1 },
    { id: "b", batch: 1 },
    { id: "c", batch: 2 },
  ];
  const ids = (plan: ReturnType<typeof planSeed>) => plan.insert.map(e => e.id);

  it("inserts the whole library on a fresh install", () => {
    expect(ids(planSeed(library, null, false))).toEqual(["a", "b", "c"]);
  });

  it("inserts only the exercises added since the last run", () => {
    const plan = planSeed(library, ["a", "b"], false);
    expect(ids(plan)).toEqual(["c"]);
    expect(plan.received).toEqual(["a", "b", "c"]);
  });

  it("doesn't bring back an exercise the user deleted", () => {
    // "b" was received and later deleted on the phone; it stays in the received list
    expect(ids(planSeed(library, ["a", "b"], false))).not.toContain("b");
  });

  it("treats a phone seeded before ids were tracked as having batch 1", () => {
    expect(ids(planSeed(library, null, true))).toEqual(["c"]);
  });

  it("inserts everything when forced, keeping the received list", () => {
    const plan = planSeed(library, ["a", "b", "c"], false, true);
    expect(ids(plan)).toEqual(["a", "b", "c"]);
    expect(plan.received).toEqual(["a", "b", "c"]);
  });
});

describe("restoreBackup", () => {
  it("clears the rest timer and cancels its notification", async () => {
    Storage.setItemSync(
      REST_TIMER_KEY,
      JSON.stringify({ endsAt: now.toISOString(), notificationId: "n1", workoutExerciseId: "we1" })
    );

    await restoreBackup(createBackup([], [], now));

    expect(Storage.getItemSync(REST_TIMER_KEY)).toBeNull();
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith("n1");
  });

  it("refreshes body log reminders and listeners after the restore", async () => {
    jest.mocked(notifyBodyLogChange).mockClear();
    await restoreBackup(createBackup([], [], now));
    expect(notifyBodyLogChange).toHaveBeenCalledTimes(1);
  });

  it("deletes children before parents and inserts parents before children", async () => {
    await restoreBackup(createBackup([], [], now));

    const deletes = calls.filter(c => c.op === "delete").map(c => c.table);
    expect(deletes).toHaveLength(22);
    expect(deletes[0]).toBe(waterLogTable);
    expect(deletes[1]).toBe(foodLogTable);
    expect(deletes[2]).toBe(loadPlanEventTable);
    expect(deletes[3]).toBe(loadPlanTable);
    expect(deletes[4]).toBe(weighInTable);
    expect(deletes[7]).toBe(guardrailActionTable);
    expect(deletes[8]).toBe(goalTable);
    expect(deletes[9]).toBe(painTable);
    expect(deletes[10]).toBe(bodyLogTable);
    expect(deletes[15]).toBe(exerciseGroupItemTable);
    expect(deletes[16]).toBe(exerciseGroupTable);
    expect(deletes[21]).toBe(presetsTable);
  });

  it("inserts backup rows", async () => {
    const event = {
      id: 1,
      color: "#000",
      locked: false,
      start: now.toISOString(),
      end: now.toISOString(),
      title: "Push",
      presetId: null,
      trip: false,
      busy: false,
    };
    await restoreBackup(createBackup([event], [], now));

    expect(calls.find(c => c.op === "insert" && c.table === eventsTable)?.rows).toEqual([event]);
  });

  it("inserts a backup's goals", async () => {
    const goal = {
      id: "g1",
      exerciseId: "e1",
      metric: "reps",
      value: 12,
      minReps: null,
      tier: "gold",
      createdAt: now.toISOString(),
      archivedAt: null,
    };
    await restoreBackup(createBackup([], [], now, { ...emptyWorkoutData(), goals: [goal] }));

    expect(calls.find(c => c.op === "insert" && c.table === goalTable)?.rows).toEqual([goal]);
  });

  it("inserts a backup's guardrail actions", async () => {
    const action = {
      id: "ga1",
      key: "volume:vertical_pull",
      kind: "dismiss",
      fix: null,
      level: 1.5,
      createdAt: now.toISOString(),
      until: now.toISOString(),
      appliedWorkoutId: null,
      undoneAt: null,
    };
    await restoreBackup(
      createBackup([], [], now, { ...emptyWorkoutData(), guardrailActions: [action] })
    );

    expect(calls.find(c => c.op === "insert" && c.table === guardrailActionTable)?.rows).toEqual([
      action,
    ]);
  });

  it("inserts a backup's load plans and their events", async () => {
    const plan = {
      id: "lp1",
      exerciseId: "e1",
      loadKg: 20,
      targetKg: 32,
      stepKg: 2,
      weeksPerStep: 2,
      loadSince: "2026-12-22",
      createdAt: now.toISOString(),
      archivedAt: null,
    };
    const planEvent = {
      id: "le1",
      exerciseId: "e1",
      planId: "lp1",
      date: "2026-12-22",
      kind: "started",
      loadKg: 20,
      offer: null,
    };
    await restoreBackup(
      createBackup([], [], now, {
        ...emptyWorkoutData(),
        loadPlans: [plan],
        loadPlanEvents: [planEvent],
      })
    );

    expect(calls.find(c => c.op === "insert" && c.table === loadPlanTable)?.rows).toEqual([plan]);
    expect(calls.find(c => c.op === "insert" && c.table === loadPlanEventTable)?.rows).toEqual([
      planEvent,
    ]);
  });

  it("inserts a backup's food logs", async () => {
    const food = {
      id: "f1",
      at: now.toISOString(),
      meal: "lunch",
      description: "Chicken and rice",
      kcal: 640,
      protein: 45,
      carbs: 70,
      fat: 18,
      source: "chatgpt",
    };
    await restoreBackup(createBackup([], [], now, { ...emptyWorkoutData(), foodLogs: [food] }));

    expect(calls.find(c => c.op === "insert" && c.table === foodLogTable)?.rows).toEqual([food]);
  });

  it("inserts a backup's water logs", async () => {
    const water = { id: "w1", at: now.toISOString(), ml: 250, source: "app" };
    await restoreBackup(createBackup([], [], now, { ...emptyWorkoutData(), waterLogs: [water] }));

    expect(calls.find(c => c.op === "insert" && c.table === waterLogTable)?.rows).toEqual([water]);
  });

  it("inserts a backup's body logs and the pain row pointing at them", async () => {
    const log = {
      id: "bl1",
      date: "2026-12-08",
      kind: "pain",
      cause: null,
      note: null,
      status: "ongoing",
      lasted: null,
      goneOn: null,
      massageType: null,
      intensity: null,
      severity: null,
    };
    const pain = {
      id: "p1",
      date: "2026-12-08",
      kind: "joint",
      part: "elbow",
      side: null,
      score: 6,
      setId: null,
      workoutId: null,
      note: null,
      reason: null,
      workoutExerciseId: null,
      logId: "bl1",
      digits: null,
    };
    await restoreBackup(
      createBackup([], [], now, { ...emptyWorkoutData(), bodyLogs: [log], pain: [pain] })
    );

    const order = calls.filter(c => c.op === "insert").map(c => c.table);
    expect(calls.find(c => c.op === "insert" && c.table === bodyLogTable)?.rows).toEqual([log]);
    expect(calls.find(c => c.op === "insert" && c.table === painTable)?.rows).toEqual([pain]);
    expect(order.indexOf(bodyLogTable)).toBeLessThan(order.indexOf(painTable));
  });

  it("re-seeds exercises after a v1 restore, even if seeded before", async () => {
    Storage.setItemSync("exercises.seeded", "1");

    await restoreBackup(v1);

    expect(insertedRows()).toHaveLength(seed.length);
  });

  it("does not re-seed after a v2 restore", async () => {
    await restoreBackup(createBackup([], [], now));

    expect(exerciseInserts()).toHaveLength(0);
  });
});
