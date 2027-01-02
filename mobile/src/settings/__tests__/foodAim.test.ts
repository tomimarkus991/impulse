import { beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));

import { Storage } from "../../test/kvStoreMock";
import { getFoodAim, setFoodAim } from "../foodAim";

describe("foodAim", () => {
  beforeEach(() => {
    Storage.clearSync();
  });

  it("is Keep until another aim is picked, and remembers the pick", () => {
    expect(getFoodAim()).toBe("keep");
    setFoodAim("lose");
    expect(getFoodAim()).toBe("lose");
    setFoodAim("build");
    expect(getFoodAim()).toBe("build");
  });

  it("reads anything unexpected as Keep", () => {
    Storage.setItemSync("food.aim", "bulk");
    expect(getFoodAim()).toBe("keep");
  });
});
