import { describe, expect, it, jest } from "@jest/globals";
import {
  deleteSession,
  deleteWeighIn,
  loadSiteEntries,
  loadWeighIns,
  saveSession,
  saveWeighIn,
  updateWeighIn,
} from "../measurements";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

describe("measurements db", () => {
  it("saves a weigh-in", () => {
    saveWeighIn(78.2, new Date("2026-12-14T07:12:00.000Z"));
    expect(loadWeighIns()[0]).toMatchObject({ kg: 78.2, source: "quick" });
  });

  it("saves a session, its measurements and a changed weigh-in in one go", () => {
    const id = saveSession({
      at: new Date("2026-12-14T08:00:00.000Z"),
      pumped: false,
      hoursSinceWorkout: 50,
      weighInKg: 78.4,
      todayKg: 78.2,
      values: [
        { site: "upperArmFlexed", side: "left", cm: 36.5, cm2: 36.7 },
        { site: "waist", side: "none", cm: 82, cm2: null },
      ],
    });
    expect(loadSiteEntries().filter(e => e.sessionId === id)).toHaveLength(2);
    expect(loadWeighIns().find(w => w.measurementSessionId === id)?.kg).toBe(78.4);
  });

  it("writes no weigh-in when the session's matches today's", () => {
    const before = loadWeighIns().length;
    saveSession({
      at: new Date(),
      pumped: false,
      hoursSinceWorkout: null,
      weighInKg: 78.2,
      todayKg: 78.2,
      values: [],
    });
    expect(loadWeighIns()).toHaveLength(before);
  });

  it("deleting a session deletes its measurements and keeps its weigh-in unlinked", () => {
    const id = saveSession({
      at: new Date(),
      pumped: true,
      hoursSinceWorkout: 3,
      weighInKg: 79,
      todayKg: null,
      values: [{ site: "chest", side: "none", cm: 101, cm2: null }],
    });
    deleteSession(id);
    expect(loadSiteEntries().some(e => e.sessionId === id)).toBe(false);
    expect(loadWeighIns().find(w => w.kg === 79)?.measurementSessionId).toBeNull();
  });

  it("edits and deletes a weigh-in", () => {
    const id = saveWeighIn(80, new Date());
    updateWeighIn(id, 80.5);
    expect(loadWeighIns().find(w => w.id === id)?.kg).toBe(80.5);
    deleteWeighIn(id);
    expect(loadWeighIns().some(w => w.id === id)).toBe(false);
  });
});
