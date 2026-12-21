import { beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../../test/kvStoreMock"));
jest.mock("../../../sync/upload", () => ({ markDataChanged: jest.fn() }));

import { markDataChanged } from "../../../sync/upload";
import { Storage } from "../../../test/kvStoreMock";
import { syncLeftRightCheck } from "../leftRightCheck";

const marked = markDataChanged as jest.MockedFunction<typeof markDataChanged>;

describe("syncLeftRightCheck", () => {
  beforeEach(() => {
    Storage.clearSync();
    marked.mockClear();
  });

  it("marks the data changed once per phone, so the next upload carries migration 0066", () => {
    syncLeftRightCheck();
    syncLeftRightCheck();
    expect(marked).toHaveBeenCalledTimes(1);
  });

  it("marks it once more on a phone that only flagged 0066, for migration 0069", () => {
    Storage.setItemSync("exercises.leftRightCheckSynced", "1");
    syncLeftRightCheck();
    syncLeftRightCheck();
    expect(marked).toHaveBeenCalledTimes(1);
  });

  it("marks it once more on a phone that flagged 0069, for migration 0070", () => {
    Storage.setItemSync("exercises.leftRightCheckSynced", "2");
    syncLeftRightCheck();
    syncLeftRightCheck();
    expect(marked).toHaveBeenCalledTimes(1);
  });

  it("marks it once more on a phone that flagged 0070, for migration 0071", () => {
    Storage.setItemSync("exercises.leftRightCheckSynced", "3");
    syncLeftRightCheck();
    syncLeftRightCheck();
    expect(marked).toHaveBeenCalledTimes(1);
  });
});
