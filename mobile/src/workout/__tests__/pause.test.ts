import { describe, expect, it } from "@jest/globals";
import { activeMs, closedPauseMs, clockStartMs, isPaused, resumeChanges } from "../pause";

const T0 = "2026-12-04T10:00:00.000Z";
const at = (min: number) => new Date(Date.parse(T0) + min * 60_000).toISOString();
const ms = (min: number) => min * 60_000;
const running = { startedAt: T0, finishedAt: null, pausedAt: null, pausedMs: 0 };

describe("activeMs", () => {
  it("counts from the start to now while running", () => {
    expect(activeMs(running, Date.parse(at(30)))).toBe(ms(30));
  });

  it("stops at the pause", () => {
    const w = { ...running, pausedAt: at(20) };
    expect(activeMs(w, Date.parse(at(50)))).toBe(ms(20));
  });

  it("leaves out earlier pauses", () => {
    const w = { ...running, pausedMs: ms(15) };
    expect(activeMs(w, Date.parse(at(60)))).toBe(ms(45));
  });

  it("ends at the finish", () => {
    const w = { ...running, finishedAt: at(70), pausedMs: ms(10) };
    expect(activeMs(w, Date.parse(at(999)))).toBe(ms(60));
  });
});

describe("resumeChanges", () => {
  it("adds the pause to the paused time and clears it", () => {
    const w = { ...running, pausedAt: at(20), pausedMs: ms(5) };
    expect(resumeChanges(w, Date.parse(at(32)))).toEqual({
      pausedAt: null,
      pausedMs: ms(17),
      pauses: JSON.stringify([[at(20), at(32)]]),
    });
  });

  it("adds the pause to the ones before it", () => {
    const w = {
      ...running,
      pausedAt: at(20),
      pausedMs: ms(5),
      pauses: JSON.stringify([[at(5), at(10)]]),
    };
    expect(JSON.parse(resumeChanges(w, Date.parse(at(32)))!.pauses)).toEqual([
      [at(5), at(10)],
      [at(20), at(32)],
    ]);
  });

  it("changes nothing on a running workout", () => {
    expect(resumeChanges(running, Date.parse(at(32)))).toBeNull();
  });

  it("keeps the clock where the pause left it", () => {
    const paused = { ...running, pausedAt: at(20), pausedMs: ms(5) };
    const now = Date.parse(at(48));
    const resumed = { ...paused, ...resumeChanges(paused, now)! };
    expect(activeMs(resumed, now)).toBe(activeMs(paused, now));
    expect(isPaused(resumed)).toBe(false);
  });
});

describe("clockStartMs", () => {
  it("moves the start later by the paused time", () => {
    expect(clockStartMs({ startedAt: T0, pausedMs: ms(3) })).toBe(Date.parse(at(3)));
  });
});

describe("closedPauseMs", () => {
  it("is the pause's length on resume", () => {
    expect(closedPauseMs({ pausedAt: at(20) }, Date.parse(at(95)))).toBe(ms(75));
  });

  it("is null for a running workout", () => {
    expect(closedPauseMs({ pausedAt: null }, Date.parse(at(95)))).toBeNull();
  });
});
