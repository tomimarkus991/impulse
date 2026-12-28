import { beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));

import { Storage } from "../../test/kvStoreMock";
import { dismissMissedNote, loadDismissedMissedNotes } from "../missedNote";

describe("missedNote settings", () => {
  beforeEach(() => {
    Storage.clearSync();
  });

  it("remembers a dismissed note", () => {
    expect(loadDismissedMissedNotes()).toEqual(new Set());
    dismissMissedNote(7);
    dismissMissedNote(9);
    expect(loadDismissedMissedNotes()).toEqual(new Set([7, 9]));
  });

  it("reads a broken value as nothing dismissed", () => {
    Storage.setItemSync("calendar.missedNoteDismissed", "{");
    expect(loadDismissedMissedNotes()).toEqual(new Set());
  });
});
