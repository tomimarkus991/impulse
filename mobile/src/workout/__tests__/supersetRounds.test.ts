import { describe, expect, it } from "@jest/globals";
import { isRoundOpen, syncRounds, toggleRound, type RoundsState } from "../supersetRounds";

const fresh = (current: number | null): RoundsState => ({ current, manual: new Map() });

describe("isRoundOpen", () => {
  it("opens only the current round by default", () => {
    const s = fresh(1);
    expect([0, 1, 2].map(r => isRoundOpen(s, r))).toEqual([false, true, false]);
  });

  it("opens every round when there is no current one (all done, or read only)", () => {
    const s = fresh(null);
    expect([0, 1, 2].map(r => isRoundOpen(s, r))).toEqual([true, true, true]);
  });

  it("follows the user's choice over the default", () => {
    const s = toggleRound(toggleRound(fresh(1), 0), 1);
    expect([0, 1, 2].map(r => isRoundOpen(s, r))).toEqual([true, false, false]);
  });
});

describe("toggleRound", () => {
  it("flips a round, and back", () => {
    const once = toggleRound(fresh(0), 2);
    expect(isRoundOpen(once, 2)).toBe(true);
    expect(isRoundOpen(toggleRound(once, 2), 2)).toBe(false);
  });

  it("leaves the state it was given alone", () => {
    const s = fresh(0);
    toggleRound(s, 1);
    expect(s.manual.size).toBe(0);
  });
});

describe("syncRounds", () => {
  it("returns the same state while the current round stays", () => {
    const s = toggleRound(fresh(1), 0);
    expect(syncRounds(s, 1)).toBe(s);
  });

  it("opens the new current round even if the user had closed it", () => {
    const s = toggleRound(fresh(0), 1);
    expect(isRoundOpen(s, 1)).toBe(true);
    const closed = toggleRound(s, 1);
    expect(isRoundOpen(closed, 1)).toBe(false);
    expect(isRoundOpen(syncRounds(closed, 1), 1)).toBe(true);
  });

  it("closes the finished round unless the user opened it", () => {
    expect(isRoundOpen(syncRounds(fresh(0), 1), 0)).toBe(false);
    const opened = toggleRound(fresh(1), 0);
    expect(isRoundOpen(syncRounds(opened, 2), 0)).toBe(true);
  });

  it("forgets a choice made on the round while it was current", () => {
    // Closed round 1 while doing it, then finished it: it stays closed like any finished round
    const s = syncRounds(toggleRound(fresh(1), 1), 2);
    expect(isRoundOpen(s, 1)).toBe(false);
    // Opened it again later, then it became current again after an undo: open
    expect(isRoundOpen(syncRounds(toggleRound(s, 1), 1), 1)).toBe(true);
  });
});
