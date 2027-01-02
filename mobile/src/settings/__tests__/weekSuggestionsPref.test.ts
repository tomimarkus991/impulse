import { beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));

import { Storage } from "../../test/kvStoreMock";
import { getWeekSuggestions, setWeekSuggestions } from "../weekSuggestionsPref";

describe("weekSuggestionsPref", () => {
  beforeEach(() => {
    Storage.clearSync();
  });

  it("is on until turned off, and remembers the switch", () => {
    expect(getWeekSuggestions()).toBe(true);
    setWeekSuggestions(false);
    expect(getWeekSuggestions()).toBe(false);
    setWeekSuggestions(true);
    expect(getWeekSuggestions()).toBe(true);
  });

  it("reads anything unexpected as on", () => {
    Storage.setItemSync("calendar.weekSuggestions", "maybe");
    expect(getWeekSuggestions()).toBe(true);
  });
});
