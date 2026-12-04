import { describe, expect, it } from "@jest/globals";
import { afterConfirm, extendEndsAt, remainingSec } from "../restTimer";

const we = (
  id: string,
  position: number,
  supersetGroup: string | null,
  restSec: number | null,
  section = "main"
) => ({
  id,
  position,
  section,
  supersetGroup,
  restSec,
});

describe("afterConfirm", () => {
  it("starts the exercise's rest for a single exercise", () => {
    expect(afterConfirm([we("a", 0, null, 180)], "a")).toEqual({ kind: "timer", seconds: 180 });
  });
  it("never rests after a warm-up, even one with an old rest", () => {
    expect(afterConfirm([we("a", 0, null, 90, "warmup")], "a")).toEqual({ kind: "none" });
  });
  it("has no timer when no rest is set", () => {
    expect(afterConfirm([we("a", 0, null, null)], "a")).toEqual({ kind: "none" });
  });
  it("highlights the next superset member instead of resting", () => {
    const list = [we("a", 0, "A", 60), we("b", 1, "A", 120), we("c", 2, null, 90)];
    expect(afterConfirm(list, "a")).toEqual({ kind: "next", workoutExerciseId: "b" });
  });
  it("rests after the group's last member, using its rest", () => {
    const list = [we("a", 0, "A", 60), we("b", 1, "A", 120)];
    expect(afterConfirm(list, "b")).toEqual({ kind: "timer", seconds: 120 });
  });
  it("rests after A1 when A2 has no row in this round", () => {
    const list = [
      { ...we("a", 0, "A", null), rows: 4 },
      { ...we("b", 1, "A", 120), rows: 3 },
    ];
    expect(afterConfirm(list, "a", 2)).toEqual({ kind: "next", workoutExerciseId: "b" });
    expect(afterConfirm(list, "a", 3)).toEqual({ kind: "timer", seconds: 120 });
  });
  it("passes over a skipped last member but keeps its rest", () => {
    const list = [we("a", 0, "A", null), { ...we("b", 1, "A", 120), status: "skipped" }];
    expect(afterConfirm(list, "a")).toEqual({ kind: "timer", seconds: 120 });
  });
  it("treats the same letter in another section as another group", () => {
    const list = [we("a", 0, "A", 60, "accessory"), we("b", 0, "A", 120)];
    expect(afterConfirm(list, "a")).toEqual({ kind: "timer", seconds: 60 });
  });
});

describe("countdown math", () => {
  const now = new Date("2026-12-02T10:00:00.000Z");
  it("rounds remaining seconds up and never goes negative", () => {
    expect(remainingSec("2026-12-02T10:01:00.500Z", now)).toBe(61);
    expect(remainingSec("2026-12-02T09:59:00.000Z", now)).toBe(0);
  });
  it("+30 s extends from the end, or from now once it has passed", () => {
    expect(extendEndsAt("2026-12-02T10:01:00.000Z", now, 30)).toBe("2026-12-02T10:01:30.000Z");
    expect(extendEndsAt("2026-12-02T09:00:00.000Z", now, 30)).toBe("2026-12-02T10:00:30.000Z");
  });

  it("shortens with a negative number, but never to before now", () => {
    expect(extendEndsAt("2026-12-02T10:01:00.000Z", now, -30)).toBe("2026-12-02T10:00:30.000Z");
    expect(extendEndsAt("2026-12-02T10:00:10.000Z", now, -30)).toBe(now.toISOString());
  });
});
