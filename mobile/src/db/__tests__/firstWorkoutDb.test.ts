process.env.TZ = "Europe/Tallinn";

import { beforeAll, describe, expect, it, jest } from "@jest/globals";
import { db } from "../../../app/_layout";
import { REST_COLOR, REST_TITLE } from "../../utils/presets";
import { loadFirstWorkout, loadNextNudge, loadWeekEmpty } from "../nextWorkout";
import { presetsTable } from "../schema";
import { seedExercises } from "../seed/seedExercises";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("../../data/onDataChanged", () => ({ onDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));
jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));

// A Tuesday
const now = new Date(2026, 11, 29, 12);

describe("a fresh install", () => {
  // The starter presets and the library, as RootLayout makes them; nothing logged or planned
  beforeAll(async () => {
    db.insert(presetsTable)
      .values([
        { id: 1, title: "Push", color: "#312E81", pinned: true, position: 1 },
        { id: 2, title: "Pull", color: "#BE6404", pinned: true, position: 2 },
        { id: 3, title: "Legs", color: "#1e3a8a", pinned: true, position: 3 },
        { id: 4, title: REST_TITLE, color: REST_COLOR, pinned: true, position: 4 },
      ])
      .run();
    await seedExercises();
  });

  it("has no next-workout nudge before anything is finished", async () => {
    expect(await loadNextNudge(now, {}, null)).toBeNull();
  });

  it("offers Pull, on the starter Pull preset, as the first workout", async () => {
    const w = await loadFirstWorkout(now, {}, null);
    expect(w?.family).toBe("pull");
    expect(w?.routine).toMatchObject({ id: 2, title: "Pull" });
    expect(w?.exercises.length).toBeGreaterThan(0);
  });

  it("calls the week empty", async () => {
    expect(await loadWeekEmpty(now)).toBe(true);
  });
});
