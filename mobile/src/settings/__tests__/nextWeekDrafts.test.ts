import { beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));

import { Storage } from "../../test/kvStoreMock";
import { dismissWeekDrafts, dropWeekDraft, loadWeekDraftState } from "../nextWeekDrafts";

describe("nextWeekDrafts", () => {
  beforeEach(() => {
    Storage.clearSync();
  });

  it("remembers dropped drafts and Dismiss per week", () => {
    dropWeekDraft("2026-12-28", "a");
    dropWeekDraft("2026-12-28", "a");
    dropWeekDraft("2026-12-28", "b");
    expect(loadWeekDraftState("2026-12-28")).toEqual({
      dismissed: false,
      dropped: new Set(["a", "b"]),
    });
    dismissWeekDrafts("2026-12-28");
    expect(loadWeekDraftState("2026-12-28").dismissed).toBe(true);
    expect(loadWeekDraftState("2027-01-04")).toEqual({ dismissed: false, dropped: new Set() });
  });

  it("keeps only the newest 4 weeks, and survives broken JSON", () => {
    for (const w of ["2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28"])
      dismissWeekDrafts(w);
    expect(loadWeekDraftState("2026-11-30").dismissed).toBe(false);
    expect(loadWeekDraftState("2026-12-28").dismissed).toBe(true);
    Storage.setItemSync("calendar.nextWeekDrafts", "{");
    expect(loadWeekDraftState("2026-12-28").dismissed).toBe(false);
  });
});
