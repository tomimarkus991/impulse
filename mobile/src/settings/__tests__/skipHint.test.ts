import { beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));

import { Storage } from "../../test/kvStoreMock";
import { EMPTY_SKIP_HINT } from "../../workout/skipHint";
import { loadSkipHint, saveSkipHint } from "../skipHint";

describe("skipHint settings", () => {
  beforeEach(() => {
    Storage.clearSync();
  });

  it("reads a missing value as the empty state", () => {
    expect(loadSkipHint()).toEqual(EMPTY_SKIP_HINT);
  });

  it("reads a broken value as the empty state", () => {
    Storage.setItemSync("workout.skipHint", "{");
    expect(loadSkipHint()).toEqual(EMPTY_SKIP_HINT);
    Storage.setItemSync("workout.skipHint", "[1,2]");
    expect(loadSkipHint()).toEqual(EMPTY_SKIP_HINT);
  });

  it("keeps the good fields of a half-broken value", () => {
    Storage.setItemSync(
      "workout.skipHint",
      JSON.stringify({ shownIn: ["w1", 7], stoppedAt: 5, swipedLater: true })
    );
    expect(loadSkipHint()).toEqual({ ...EMPTY_SKIP_HINT, shownIn: ["w1"], swipedLater: true });
  });

  it("reads back what it saved", () => {
    const state = {
      shownIn: ["w1", "w2", "w3"],
      stoppedAt: "2026-12-03T12:00:00.000Z",
      stoppedIn: "w3",
      swipedLater: false,
      reminderIn: "w7",
      reminderDone: true,
    };
    saveSkipHint(state);
    expect(loadSkipHint()).toEqual(state);
  });
});
