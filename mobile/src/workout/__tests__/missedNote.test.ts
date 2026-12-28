process.env.TZ = "Europe/Tallinn";

import { describe, expect, it } from "@jest/globals";
import type { SelectEvent, SelectPreset } from "../../db/types";
import {
  MISSED_NOTE_KEEP,
  missedNoteEvent,
  parseDismissedMissedNotes,
  pushDismissedMissedNote,
  type MissedNoteCtx,
} from "../missedNote";

const local = (y: number, m: number, d: number, h = 0) => new Date(y, m - 1, d, h);

let nextId = 1;
const event = (start: Date, presetId: number | null, over: Partial<SelectEvent> = {}, hours = 1): SelectEvent => ({
  id: nextId++,
  color: "#000000",
  locked: false,
  start: start.toISOString(),
  end: new Date(start.getTime() + hours * 3600_000).toISOString(),
  title: "Legs",
  presetId,
  trip: false,
  busy: false,
  ...over,
});
const preset = (id: number, title: string) => ({ id, title, archived: false, color: "#b91c1c" }) as SelectPreset;
const presets = [preset(1, "Legs"), preset(2, "Pull"), preset(3, "Rest")];

// 2026-12-28 is a Monday; now is Wednesday noon
const now = local(2026, 12, 30, 12);
const ctx = (over: Partial<MissedNoteCtx> = {}, statuses: Record<number, string> = {}): MissedNoteCtx => ({
  weekStart: local(2026, 12, 28),
  presets,
  statusOf: id => statuses[id],
  now,
  dismissed: new Set(),
  pausedDays: new Set(),
  ...over,
});

describe("missedNoteEvent", () => {
  it("picks a past routine with nothing logged", () => {
    const tue = event(local(2026, 12, 29, 18), 1);
    expect(missedNoteEvent([tue], ctx())?.id).toBe(tue.id);
  });

  it("picks one marked Didn't train", () => {
    const mon = event(local(2026, 12, 28, 18), 1);
    expect(missedNoteEvent([mon], ctx({}, { [mon.id]: "cancelled" }))?.id).toBe(mon.id);
  });

  it("picks today's session once it's marked Didn't train", () => {
    const today = event(local(2026, 12, 30, 18), 1);
    expect(missedNoteEvent([today], ctx({}, { [today.id]: "cancelled" }))?.id).toBe(today.id);
  });

  it("skips today's unstarted, active and finished sessions", () => {
    const today = event(local(2026, 12, 30, 18), 1);
    const active = event(local(2026, 12, 29, 9), 1);
    const done = event(local(2026, 12, 29, 18), 1);
    expect(missedNoteEvent([today, active, done], ctx({}, { [active.id]: "active", [done.id]: "finished" }))).toBeNull();
  });

  it("skips sick, injured and didnt_rest", () => {
    const a = event(local(2026, 12, 28, 18), 1);
    const b = event(local(2026, 12, 29, 9), 1);
    const c = event(local(2026, 12, 29, 18), 1);
    expect(
      missedNoteEvent([a, b, c], ctx({}, { [a.id]: "sick", [b.id]: "injured", [c.id]: "didnt_rest" }))
    ).toBeNull();
  });

  it("skips rest routines, non-routines, multi-day events and paused days", () => {
    const rest = event(local(2026, 12, 28, 18), 3, { title: "Rest" });
    const plain = event(local(2026, 12, 28, 19), null, { title: "Dentist" });
    const long = event(local(2026, 12, 28, 9), 2, { title: "Pull" }, 30);
    const trip = event(local(2026, 12, 29, 18), 1);
    expect(missedNoteEvent([rest, plain, long, trip], ctx({ pausedDays: new Set(["2026-12-29"]) }))).toBeNull();
  });

  it("doesn't let a Didn't train marked ahead take the note from an earlier miss", () => {
    const tue = event(local(2026, 12, 29, 18), 1);
    const fri = event(local(2027, 1, 1, 18), 1);
    expect(missedNoteEvent([tue, fri], ctx({}, { [fri.id]: "cancelled" }))?.id).toBe(tue.id);
  });

  it("shows nothing outside the current week", () => {
    const tue = event(local(2026, 12, 22, 18), 1);
    expect(missedNoteEvent([tue], ctx({ weekStart: local(2026, 12, 21) }))).toBeNull();
    // Next week's page, looked at with this week's miss in hand: still nothing
    const thisWeek = event(local(2026, 12, 29, 18), 1);
    expect(missedNoteEvent([thisWeek], ctx({ weekStart: local(2027, 1, 4) }))).toBeNull();
  });

  it("picks the later of two misses, and the earlier once that one is dismissed", () => {
    const mon = event(local(2026, 12, 28, 18), 1);
    const tue = event(local(2026, 12, 29, 18), 1);
    expect(missedNoteEvent([mon, tue, tue], ctx())?.id).toBe(tue.id);
    expect(missedNoteEvent([mon, tue], ctx({ dismissed: new Set([tue.id]) }))?.id).toBe(mon.id);
  });
});

describe("dismissed list", () => {
  it("keeps only numbers and reads bad JSON as empty", () => {
    expect(parseDismissedMissedNotes('[1,"x",2,null]')).toEqual([1, 2]);
    expect(parseDismissedMissedNotes("{")).toEqual([]);
    expect(parseDismissedMissedNotes(null)).toEqual([]);
  });

  it("moves a re-dismissed id to the end and keeps the newest", () => {
    expect(pushDismissedMissedNote([1, 2, 3], 1)).toEqual([2, 3, 1]);
    const many = Array.from({ length: MISSED_NOTE_KEEP }, (_, i) => i);
    expect(pushDismissedMissedNote(many, 99)).toEqual([...many.slice(1), 99]);
  });
});
