import { describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));

import { dismissReadiness, isReadinessDismissed } from "../readinessDismissed";

describe("readinessDismissed", () => {
  it("remembers × per workout", () => {
    expect(isReadinessDismissed("w1")).toBe(false);
    dismissReadiness("w1");
    expect(isReadinessDismissed("w1")).toBe(true);
    expect(isReadinessDismissed("w2")).toBe(false);
  });
});
