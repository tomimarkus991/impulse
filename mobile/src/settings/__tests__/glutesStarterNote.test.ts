import { beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));

import { Storage } from "expo-sqlite/kv-store";
import {
  clearGlutesStarterNote,
  glutesStarterNotePreset,
  showGlutesStarterNote,
} from "../glutesStarterNote";

beforeEach(() => {
  Storage.clearSync();
});

describe("glutes starter note", () => {
  it("names no preset until the starter is added", () => {
    expect(glutesStarterNotePreset()).toBeNull();
  });

  it("names the preset the starter went into, until ✕ clears it", () => {
    showGlutesStarterNote(3);
    expect(glutesStarterNotePreset()).toBe(3);
    clearGlutesStarterNote();
    expect(glutesStarterNotePreset()).toBeNull();
  });

  it("reads a value it can't use as no preset", () => {
    Storage.setItemSync("onboarding.glutesStarterNote", "legs");
    expect(glutesStarterNotePreset()).toBeNull();
  });
});
