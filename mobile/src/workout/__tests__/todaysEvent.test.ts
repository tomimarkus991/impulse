import { describe, expect, it } from "@jest/globals";
import type { SelectEvent, SelectPreset } from "../../db/types";
import { todaysOpenEvent } from "../todaysEvent";

const push: SelectPreset = {
  id: 1,
  title: "Push",
  color: "#00f",
  locked: false,
  pinned: false,
  position: 0,
  archived: false,
  emoji: null,
};
const pull: SelectPreset = { ...push, id: 2, title: "Pull" };
const presets = [push, pull];
const event = (id: number, start: string, presetId: number | null = 1): SelectEvent => ({
  id,
  title: presetId === 2 ? "Pull" : "Push",
  color: "#00f",
  locked: false,
  start,
  end: start,
  presetId,
  trip: false,
  busy: false,
});
const now = new Date(2026, 11, 4, 15, 20);
const at = (day: number, hour: number) => new Date(2026, 11, day, hour).toISOString();

describe("todaysOpenEvent", () => {
  it("takes today's planned event for the routine", () => {
    const planned = event(5, at(4, 8));
    expect(todaysOpenEvent([planned], push, presets, new Set(), now)).toBe(planned);
  });

  it("takes the earliest when there are two", () => {
    const early = event(5, at(4, 7));
    const late = event(6, at(4, 18));
    expect(todaysOpenEvent([late, early], push, presets, new Set(), now)).toBe(early);
  });

  it("skips events with a workout, other days and other routines", () => {
    const events = [event(5, at(4, 8)), event(6, at(3, 8)), event(7, at(4, 9), 2)];
    expect(todaysOpenEvent(events, push, presets, new Set([5]), now)).toBeNull();
  });

  it("never takes a typed event named like the routine", () => {
    const typed = event(8, at(4, 8), null);
    expect(todaysOpenEvent([typed], push, presets, new Set(), now)).toBeNull();
  });
});
