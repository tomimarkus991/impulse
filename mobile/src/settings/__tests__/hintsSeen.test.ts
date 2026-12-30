import { beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));

import { Storage } from "../../test/kvStoreMock";
import {
  isHintSeen,
  markHintSeen,
  markHintsSeen,
  parseHintsSeen,
  resetHints,
  subscribeHintsSeen,
} from "../hintsSeen";

describe("parseHintsSeen", () => {
  it("reads a missing value as none seen", () => {
    expect(parseHintsSeen(null)).toEqual([]);
  });

  it("reads a broken value as none seen", () => {
    expect(parseHintsSeen("{")).toEqual([]);
    expect(parseHintsSeen('{"rest":true}')).toEqual([]);
    expect(parseHintsSeen("null")).toEqual([]);
  });

  it("keeps the ids and drops anything else", () => {
    expect(parseHintsSeen('["rest", 7, "steps"]')).toEqual(["rest", "steps"]);
  });
});

describe("hints seen", () => {
  beforeEach(() => {
    resetHints();
    Storage.clearSync();
  });

  it("marks one hint seen and stores it", () => {
    expect(isHintSeen("rest")).toBe(false);
    markHintSeen("rest");
    expect(isHintSeen("rest")).toBe(true);
    expect(isHintSeen("steps")).toBe(false);
    expect(parseHintsSeen(Storage.getItemSync("hints.seen"))).toEqual(["rest"]);
  });

  it("marks several at once, each stored once", () => {
    markHintSeen("next");
    markHintsSeen(["balance", "next", "achievements"]);
    expect(parseHintsSeen(Storage.getItemSync("hints.seen"))).toEqual([
      "next",
      "balance",
      "achievements",
    ]);
  });

  it("tells listeners about a change, not about a repeat", () => {
    const heard = jest.fn();
    const off = subscribeHintsSeen(heard);
    markHintSeen("rest");
    markHintSeen("rest");
    expect(heard).toHaveBeenCalledTimes(1);
    off();
    markHintSeen("steps");
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it("resets the hints and piece ③'s skip hint", () => {
    markHintSeen("rest");
    Storage.setItemSync("workout.skipHint", '{"shownIn":["w1"]}');
    resetHints();
    expect(isHintSeen("rest")).toBe(false);
    expect(Storage.getItemSync("hints.seen")).toBeNull();
    expect(Storage.getItemSync("workout.skipHint")).toBeNull();
  });
});
