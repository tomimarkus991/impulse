import { describe, expect, it } from "@jest/globals";
import { newPrState } from "../newPr";
import type { ProgressEvent } from "../records";
import type { ProgressSet } from "../types";

const ev = (p: Partial<ProgressEvent>): ProgressEvent =>
  ({
    type: "pr",
    kind: "load",
    exerciseId: "pull",
    workoutId: "w2",
    setId: "s",
    startedAt: "2025-03-08T08:00:00.000Z",
    finishedAt: "2025-03-08T09:00:00.000Z",
    source: "app",
    values: {} as ProgressEvent["values"],
    segments: [],
    ...p,
  }) as ProgressEvent;
const appSet = (workoutId: string, startedAt: string): ProgressSet => ({
  setId: workoutId, workoutId, exerciseId: "x", startedAt, source: "app", segments: [],
});
const main = new Set(["pull"]);
const base = { events: [ev({})], sets: [appSet("w2", "2025-03-08T08:00:00.000Z")], main, dismissed: null };

describe("newPrState", () => {
  it("lights the dot for a main-lift PR finished after the last visit", () => {
    expect(newPrState({ ...base, seenAt: "2025-03-08T08:30:00.000Z" }).dot).toBe(true);
  });

  it("keeps the dot off once the tab was seen after it", () => {
    expect(newPrState({ ...base, seenAt: "2025-03-08T10:00:00.000Z" }).dot).toBe(false);
  });

  it("keeps the dot off before the first visit is recorded", () => {
    expect(newPrState({ ...base, seenAt: null }).dot).toBe(false);
  });

  it("ignores firsts, log results and lifts that aren't main", () => {
    const events = [ev({ type: "first" }), ev({ source: "log" }), ev({ exerciseId: "fold" })];
    const s = newPrState({ ...base, events, seenAt: "2025-01-01T00:00:00.000Z" });
    expect(s.dot).toBe(false);
    expect(s.card).toBeNull();
  });

  it("counts a NO BAND first as a PR", () => {
    const s = newPrState({ ...base, events: [ev({ type: "no_band" })], seenAt: "2025-01-01T00:00:00.000Z" });
    expect(s.dot).toBe(true);
  });

  it("shows the newest PR workout's PRs on the card, even after the tab was seen", () => {
    const events = [ev({ exerciseId: "pull" }), ev({ exerciseId: "dip" }), ev({ workoutId: "w1", startedAt: "2025-03-01T08:00:00.000Z" })];
    const s = newPrState({ ...base, events, main: new Set(["pull", "dip"]), seenAt: "2025-03-09T00:00:00.000Z" });
    expect(s.card?.workoutId).toBe("w2");
    expect(s.card?.events.map(e => e.exerciseId)).toEqual(["pull", "dip"]);
  });

  it("hides the card once dismissed", () => {
    expect(newPrState({ ...base, seenAt: null, dismissed: "w2" }).card).toBeNull();
  });

  it("hides the card after a later app workout", () => {
    const sets = [...base.sets, appSet("w3", "2025-03-10T08:00:00.000Z")];
    expect(newPrState({ ...base, sets, seenAt: null }).card).toBeNull();
  });

  it("drops the dot and the card once the PR workout is deleted", () => {
    const s = newPrState({ ...base, events: [], sets: [], seenAt: "2025-03-08T08:30:00.000Z" });
    expect(s.dot).toBe(false);
    expect(s.card).toBeNull();
  });
});
