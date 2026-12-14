import { beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));

import { DEFAULT_SITES } from "../../measure/sites";
import { Storage } from "../../test/kvStoreMock";
import { getSelectedSites, setSelectedSites } from "../measureSettings";

describe("measureSettings", () => {
  beforeEach(() => {
    Storage.clearSync();
  });

  it("gives the default sites when nothing is stored", () => {
    expect(getSelectedSites()).toEqual(DEFAULT_SITES);
  });

  it("gives the default sites when the stored JSON is broken", () => {
    Storage.setItemSync("measure.selectedSites", "[\"chest\"");
    expect(getSelectedSites()).toEqual(DEFAULT_SITES);
  });

  it("drops unknown keys", () => {
    Storage.setItemSync("measure.selectedSites", JSON.stringify(["waist", "ears", "neck"]));
    expect(getSelectedSites()).toEqual(["neck", "waist"]);
  });

  it("remembers the picked sites", () => {
    setSelectedSites(["calf", "chest"]);
    expect(getSelectedSites()).toEqual(["chest", "calf"]);
  });
});
