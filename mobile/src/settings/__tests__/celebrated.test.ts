import { describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));

import { getCelebrated, setCelebrated } from "../celebrated";

describe("celebrated", () => {
  it("is null until saved, then keeps the list", () => {
    expect(getCelebrated()).toBeNull();
    setCelebrated(["a", "b"]);
    expect(getCelebrated()).toEqual(["a", "b"]);
    setCelebrated([]);
    expect(getCelebrated()).toEqual([]);
  });
});
