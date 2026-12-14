import { describe, expect, it } from "@jest/globals";
import { formatPause, isSplitSession, longPauses, pauseSummary, timeline } from "../pauseSummary";

const T0 = "2026-12-14T08:00:00.000Z";
const at = (min: number) => new Date(Date.parse(T0) + min * 60_000).toISOString();
const ms = (min: number) => min * 60_000;
const w = (pauses: [string, string][], pausedMs = 0) => ({
  pauses: JSON.stringify(pauses),
  pausedMs,
});

describe("pauseSummary", () => {
  it("is empty without a pause", () => {
    expect(pauseSummary(w([]))).toEqual({ count: 0, totalMs: 0, pauses: [] });
  });

  it("counts and adds up the recorded pauses", () => {
    const s = pauseSummary(
      w(
        [
          [at(10), at(15)],
          [at(30), at(282)],
        ],
        ms(257)
      )
    );
    expect(s.count).toBe(2);
    expect(s.totalMs).toBe(ms(257));
    expect(s.pauses[1]).toEqual({ start: at(30), end: at(282), ms: ms(252) });
  });

  it("has only the total for a workout from before pauses were recorded", () => {
    expect(pauseSummary(w([], ms(40)))).toEqual({ count: null, totalMs: ms(40), pauses: [] });
  });
});

describe("longPauses / isSplitSession", () => {
  it("a 59 min pause isn't long", () => {
    expect(longPauses(w([[at(0), at(59)]]))).toHaveLength(0);
    expect(isSplitSession(w([[at(0), at(59)]]))).toBe(false);
  });

  it("a 60 min pause is", () => {
    expect(longPauses(w([[at(0), at(60)]]))).toHaveLength(1);
    expect(isSplitSession(w([[at(0), at(60)]]))).toBe(true);
  });

  it("an old workout with only a total is never split", () => {
    expect(isSplitSession(w([], ms(300)))).toBe(false);
  });
});

describe("formatPause", () => {
  it("reads as hours and minutes", () => {
    expect(formatPause(ms(45))).toBe("45 min");
    expect(formatPause(ms(60))).toBe("1 h");
    expect(formatPause(ms(252))).toBe("4 h 12 min");
  });
});

describe("timeline", () => {
  it("alternates trained and paused from the start to the finish", () => {
    const t = timeline({ ...w([[at(20), at(260)]], ms(240)), startedAt: T0, finishedAt: at(290) });
    expect(t).toEqual([
      { kind: "trained", ms: ms(20) },
      { kind: "paused", ms: ms(240) },
      { kind: "trained", ms: ms(30) },
    ]);
  });

  it("is empty without recorded pauses", () => {
    expect(timeline({ ...w([], ms(40)), startedAt: T0, finishedAt: at(90) })).toEqual([]);
  });
});
