import { describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../../test/kvStoreMock"));

import { Storage } from "expo-sqlite/kv-store";
import { BREAK_KEY, clearTimer, loadBreakSec, loadTimer, saveBreakSec, saveTimer } from "../store";

describe("the warm-up timer's saved state", () => {
  it("break defaults to 5 s, kept between 0 and 60", () => {
    expect(loadBreakSec()).toBe(5);
    saveBreakSec(65);
    expect(loadBreakSec()).toBe(60);
    saveBreakSec(-5);
    expect(loadBreakSec()).toBe(0);
    expect(Storage.getItemSync(BREAK_KEY)).not.toBeNull();
  });

  it("the state is kept per workout, with when the warm-up started", () => {
    const state = { key: "a:1:both", phase: "step" as const, phaseStart: 1, pausedAt: 2, length: 10, leftSeconds: null };
    saveTimer("w", state, 1);
    expect(loadTimer("w")).toEqual({ state, startedAt: 1 });
    expect(loadTimer("other")).toBeNull();
    clearTimer();
    expect(loadTimer("w")).toBeNull();
  });
});
