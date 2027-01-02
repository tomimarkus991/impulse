import { describe, expect, it, jest } from "@jest/globals";
import { addWater, loadDayWater, onWaterChange, undoLastWater } from "../waterLog";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

const day = new Date(2027, 0, 2);
const at = (h: number, m = 0) => new Date(2027, 0, 2, h, m);

describe("water log", () => {
  it("adds today's glasses, leaves out other days and undoes only today's last one", () => {
    addWater(500, new Date(2027, 0, 1, 23, 50)); // yesterday
    addWater(250, at(8));
    addWater(330, at(12));
    addWater(250, new Date(2027, 0, 3, 0, 5)); // tomorrow, after midnight

    const today = loadDayWater(day);
    expect(today.totalMl).toBe(580);
    expect(today.entries.map(e => e.ml)).toEqual([250, 330]);
    expect(today.entries[0].source).toBe("app");

    expect(undoLastWater(day)).toBe(true);
    expect(loadDayWater(day).totalMl).toBe(250);
    expect(undoLastWater(day)).toBe(true);
    // Nothing left today; yesterday's glass stays
    expect(undoLastWater(day)).toBe(false);
    expect(loadDayWater(new Date(2027, 0, 1)).totalMl).toBe(500);
  });

  it("tells listeners about a change", () => {
    const fn = jest.fn();
    const off = onWaterChange(fn);
    addWater(250, at(9));
    undoLastWater(day);
    off();
    addWater(250, at(10));
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
