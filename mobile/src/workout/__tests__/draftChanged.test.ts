import { describe, expect, it } from "@jest/globals";
import { draftSnapshot, isChanged } from "../draftChanged";
import type { SegmentDraft, SetDraft } from "../types";

const segment: SegmentDraft = {
  kind: "full",
  side: "both",
  reps: 8,
  seconds: null,
  loadKg: 40,
  bands: [],
};
const draft: SetDraft = { warmup: false, segments: [segment], style: [] };

describe("isChanged", () => {
  it("is false for the draft the editor opened with", () => {
    expect(isChanged(draftSnapshot(draft), { ...draft, segments: [{ ...segment }] })).toBe(false);
  });
  it("sees a changed value, a warm-up toggle and a style tag", () => {
    const start = draftSnapshot(draft);
    expect(isChanged(start, { ...draft, segments: [{ ...segment, reps: 9 }] })).toBe(true);
    expect(isChanged(start, { ...draft, warmup: true })).toBe(true);
    expect(isChanged(start, { ...draft, style: ["slow"] })).toBe(true);
  });
  it("sees a change to an exercise setting alone (spec 26)", () => {
    const start = draftSnapshot({ ...draft, settings: { feet: "chair" } });
    expect(isChanged(start, { ...draft, settings: { feet: "chair" } })).toBe(false);
    expect(isChanged(start, { ...draft, settings: { feet: "step" } })).toBe(true);
  });
});
