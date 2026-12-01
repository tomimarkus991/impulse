import { beforeEach, describe, expect, it, jest } from "@jest/globals";

type Call = { op: "delete" | "insert"; table: unknown; rows?: unknown[] };
const calls: Call[] = [];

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

import * as Notifications from "expo-notifications";
import {
  eventsTable,
  exercisesTable,
  presetsTable,
  workoutSetSegmentsTable,
} from "../../db/schema";
import { seedExercises } from "../../db/seed/seedExercises";
import { Storage } from "../../test/kvStoreMock";
import { REST_TIMER_KEY } from "../../workout/restTimerStore";
import { createBackup, parseBackup } from "../backup";
import { restoreBackup } from "../fileBackup";

const now = new Date("2026-10-09T12:00:00.000Z");
const v1 = parseBackup(JSON.stringify({ app: "impulse", version: 1, events: [], presets: [] }));
const exerciseInserts = () => calls.filter(c => c.op === "insert" && c.table === exercisesTable);

beforeEach(() => {
  calls.length = 0;
  Storage.clearSync();
  jest.mocked(Notifications.cancelScheduledNotificationAsync).mockClear();
});

describe("seedExercises", () => {
  it("inserts the 84 seed exercises once", async () => {
    await seedExercises();
    await seedExercises();

    expect(exerciseInserts()).toHaveLength(1);
    expect(exerciseInserts()[0].rows).toHaveLength(84);
  });

  it("re-inserts when forced", async () => {
    await seedExercises();
    await seedExercises({ force: true });

    expect(exerciseInserts()).toHaveLength(2);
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

  it("deletes children before parents and inserts parents before children", async () => {
    await restoreBackup(createBackup([], [], now));

    const deletes = calls.filter(c => c.op === "delete").map(c => c.table);
    expect(deletes).toHaveLength(9);
    expect(deletes[0]).toBe(workoutSetSegmentsTable);
    expect(deletes[8]).toBe(presetsTable);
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
    };
    await restoreBackup(createBackup([event], [], now));

    expect(calls.find(c => c.op === "insert" && c.table === eventsTable)?.rows).toEqual([event]);
  });

  it("re-seeds exercises after a v1 restore, even if seeded before", async () => {
    Storage.setItemSync("exercises.seeded", "1");

    await restoreBackup(v1);

    expect(exerciseInserts()).toHaveLength(1);
    expect(exerciseInserts()[0].rows).toHaveLength(84);
  });

  it("does not re-seed after a v2 restore", async () => {
    await restoreBackup(createBackup([], [], now));

    expect(exerciseInserts()).toHaveLength(0);
  });
});
