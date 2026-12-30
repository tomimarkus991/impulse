import { describe, expect, it } from "@jest/globals";
import {
  formatDuration,
  sectionTimes,
  splitMinutes,
  usualTimes,
  versusUsual,
} from "../sectionTimes";

const T0 = "2026-12-04T10:00:00.000Z";
const at = (min: number) => new Date(Date.parse(T0) + min * 60_000).toISOString();
const ms = (min: number) => min * 60_000;
const set = (section: string, min: number, skipped = false) => ({
  section,
  completedAt: at(min),
  skipped,
});
const workout = (finish: number, extra: { pausedMs?: number; pauses?: string } = {}) => ({
  startedAt: T0,
  finishedAt: at(finish),
  pausedMs: extra.pausedMs ?? 0,
  pauses: extra.pauses,
});

describe("sectionTimes", () => {
  it("gives each gap to the later set's section and the start to the first", () => {
    const t = sectionTimes(workout(50), [
      set("warmup", 5),
      set("warmup", 12),
      set("main", 30),
      set("accessory", 45),
    ]);
    expect(t).toEqual({
      sections: { warmup: ms(12), main: ms(18), accessory: ms(15) },
      afterMs: ms(5),
      totalMs: ms(50),
      capped: false,
    });
  });

  it("follows each set when sections are done out of order", () => {
    const t = sectionTimes(workout(30), [set("main", 10), set("warmup", 15), set("main", 25)]);
    expect(t?.sections).toEqual({ main: ms(20), warmup: ms(5) });
  });

  it("ignores skipped sets and sets logged after the finish", () => {
    const t = sectionTimes(workout(30), [
      set("main", 10),
      set("accessory", 20, true),
      set("main", 25),
      set("accessory", 40),
    ]);
    expect(t?.sections).toEqual({ main: ms(25) });
    expect(t?.afterMs).toBe(ms(5));
  });

  it("is null without a finish or a logged set", () => {
    expect(sectionTimes({ ...workout(30), finishedAt: null }, [set("main", 10)])).toBeNull();
    expect(sectionTimes(workout(30), [set("main", 10, true)])).toBeNull();
    expect(sectionTimes(workout(30), [])).toBeNull();
  });

  it("takes a recorded pause out of the gap it fell in", () => {
    const pauses = JSON.stringify([[at(12), at(22)]]);
    const t = sectionTimes(workout(40, { pausedMs: ms(10), pauses }), [
      set("warmup", 10),
      set("main", 30),
    ]);
    expect(t?.sections).toEqual({ warmup: ms(10), main: ms(10) });
    expect(t?.totalMs).toBe(ms(30));
  });

  it("splits a pause across the gaps it spans", () => {
    const pauses = JSON.stringify([[at(8), at(14)]]);
    const t = sectionTimes(workout(30, { pausedMs: ms(6), pauses }), [
      set("warmup", 10),
      set("main", 20),
    ]);
    expect(t?.sections).toEqual({ warmup: ms(8), main: ms(6) });
  });

  it("takes unrecorded paused time out of the longest gap", () => {
    const t = sectionTimes(workout(50, { pausedMs: ms(15) }), [
      set("warmup", 5),
      set("main", 35),
      set("main", 45),
    ]);
    expect(t?.sections).toEqual({ warmup: ms(5), main: ms(25) });
  });

  it("spills unrecorded paused time over to the next longest gap", () => {
    const t = sectionTimes(workout(30, { pausedMs: ms(14) }), [set("warmup", 10), set("main", 22)]);
    // gaps 10, 12, 8: the 12 goes, then 2 from the 10
    expect(t?.sections).toEqual({ warmup: ms(8), main: 0 });
  });

  it("counts a long gap without a pause as the cap", () => {
    const t = sectionTimes(workout(70), [set("warmup", 5), set("main", 60)]);
    expect(t?.sections).toEqual({ warmup: ms(5), main: ms(20) });
    expect(t?.afterMs).toBe(ms(10));
    expect(t?.capped).toBe(true);
  });

  it("doesn't cap a gap that is long only because of a pause", () => {
    const pauses = JSON.stringify([[at(10), at(40)]]);
    const t = sectionTimes(workout(50, { pausedMs: ms(30), pauses }), [
      set("main", 5),
      set("main", 45),
    ]);
    expect(t?.sections).toEqual({ main: ms(15) });
    expect(t?.capped).toBe(false);
  });

  it("never gives a set logged before the start negative time", () => {
    const t = sectionTimes(workout(20), [
      { section: "main", completedAt: at(-5), skipped: false },
      set("main", 10),
    ]);
    expect(t?.sections).toEqual({ main: ms(10) });
  });
});

describe("usualTimes", () => {
  const t = (warmup: number | null, main: number) => ({
    sections: { ...(warmup != null ? { warmup: ms(warmup) } : {}), main: ms(main) },
    afterMs: 0,
    totalMs: ms((warmup ?? 0) + main),
    capped: false,
  });

  it("averages the last five per section", () => {
    const u = usualTimes([t(10, 40), t(14, 44), t(12, 42), t(12, 42), t(12, 42), t(100, 100)]);
    expect(u.sections).toEqual({ warmup: ms(12), main: ms(42) });
    expect(u.totalMs).toBe(ms(54));
  });

  it("leaves out a section fewer than two workouts had", () => {
    const u = usualTimes([t(10, 40), t(null, 50)]);
    expect(u.sections).toEqual({ main: ms(45) });
  });

  it("has nothing from a single workout", () => {
    expect(usualTimes([t(10, 40)])).toEqual({ sections: {}, totalMs: null });
  });
});

describe("formatDuration", () => {
  it("reads as minutes and hours", () => {
    expect(formatDuration(ms(45))).toBe("45 min");
    expect(formatDuration(ms(70))).toBe("1 h 10 min");
    expect(formatDuration(ms(120))).toBe("2 h");
    expect(formatDuration(20_000)).toBe("1 min");
    expect(formatDuration(0)).toBe("0 min");
  });
});

describe("splitMinutes", () => {
  const sec = (s: number) => s * 1000;
  it("adds up to the total's minutes, where rounding each part would not", () => {
    // 26:20 + 67:40 + 53:30 + 0:28 = 2:27:58, "2 h 28 min"; rounded alone they make 149
    const parts = [sec(26 * 60 + 20), sec(67 * 60 + 40), sec(53 * 60 + 30), sec(28)];
    const split = splitMinutes(parts);
    expect(split.reduce((a, b) => a + b, 0)).toBe(148);
    expect(split).toEqual([26, 67, 54, 1]);
  });
  it("leaves parts that already add up as they round", () =>
    expect(splitMinutes([ms(18), ms(71), ms(13), sec(40)])).toEqual([18, 71, 13, 1]));
  it("gives a part with any time at least 1 min", () =>
    expect(splitMinutes([ms(30), sec(10)])).toEqual([29, 1]));
  it("keeps an empty part at 0", () => expect(splitMinutes([ms(5), 0])).toEqual([5, 0]));
  it("is empty for no time", () => expect(splitMinutes([0, 0])).toEqual([0, 0]));
});

describe("versusUsual", () => {
  it("flags only a clear difference", () => {
    expect(versusUsual(ms(20), ms(13))).toBe("up");
    expect(versusUsual(ms(13), ms(18))).toBe("down");
    expect(versusUsual(ms(38), ms(40))).toBeNull();
    expect(versusUsual(ms(70), ms(64))).toBeNull();
  });
});
