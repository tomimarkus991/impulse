import { beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));

import { Storage } from "../../test/kvStoreMock";
import { getWaterGoal, setWaterGoal } from "../waterGoal";

describe("waterGoal", () => {
  beforeEach(() => {
    Storage.clearSync();
  });

  it("is null (the goal from weight) until one is typed, and remembers it", () => {
    expect(getWaterGoal()).toBeNull();
    setWaterGoal(3200);
    expect(getWaterGoal()).toBe(3200);
  });

  it("goes back to the goal from weight on reset", () => {
    setWaterGoal(3200);
    setWaterGoal(null);
    expect(getWaterGoal()).toBeNull();
  });

  it("reads anything unexpected as no goal of its own", () => {
    Storage.setItemSync("water.goalMl", "lots");
    expect(getWaterGoal()).toBeNull();
  });
});
