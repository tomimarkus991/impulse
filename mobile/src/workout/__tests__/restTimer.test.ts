import { describe, expect, it } from "@jest/globals";
import {
  afterConfirm,
  extendEndsAt,
  manualRest,
  remainingSec,
  restedSec,
  restForSet,
  restStart,
} from "../restTimer";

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
  it("never rests after a warm-up set, alone or in a superset", () => {
    expect(afterConfirm([we("a", 0, null, 180)], "a", 0, true)).toEqual({ kind: "none" });
    const list = [we("a", 0, "A", 60), we("b", 1, "A", 120)];
    expect(afterConfirm(list, "b", 0, true)).toEqual({ kind: "none" });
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

describe("restedSec", () => {
  const timer = {
    startedAt: "2026-01-01T10:00:00.000Z",
    endsAt: "2026-01-01T10:02:00.000Z",
    totalSec: 120,
  };

  it("is the timer's full length when it ran to the end", () => {
    expect(restedSec(timer, new Date("2026-01-01T10:02:00.000Z"))).toBe(120);
    // Seen later (the app was closed at 0): still only its length
    expect(restedSec(timer, new Date("2026-01-01T10:09:00.000Z"))).toBe(120);
  });

  it("counts a +30 s or −30 s change, since it moves the end", () => {
    expect(restedSec({ ...timer, endsAt: "2026-01-01T10:02:30.000Z" }, new Date(2e12))).toBe(150);
    expect(restedSec({ ...timer, endsAt: "2026-01-01T10:01:30.000Z" }, new Date(2e12))).toBe(90);
  });

  it("is the time until Skip for a skipped timer", () => {
    expect(restedSec(timer, new Date("2026-01-01T10:01:05.400Z"))).toBe(65);
  });

  it("is null under 10 s", () => {
    expect(restedSec(timer, new Date("2026-01-01T10:00:09.000Z"))).toBeNull();
  });

  it("works out the start of a timer saved before it kept one", () => {
    const { startedAt: _s, ...old } = timer;
    expect(restedSec(old, new Date("2026-01-01T10:01:00.000Z"))).toBe(60);
  });
});

describe("restForSet", () => {
  const exercises = [
    we("a", 0, null, 120),
    we("b1", 1, "g", null),
    we("b2", 2, "g", 90),
    we("c", 3, null, 60),
  ];

  it("gives the rest to the next set of the exercise that started it", () => {
    expect(restForSet({ workoutExerciseId: "a", sec: 125 }, "a", exercises)).toBe(125);
  });

  it("gives a superset's rest to the next round, whichever member comes first", () => {
    expect(restForSet({ workoutExerciseId: "b2", sec: 95 }, "b1", exercises)).toBe(95);
  });

  it("is null for another exercise, or with no rest", () => {
    expect(restForSet({ workoutExerciseId: "a", sec: 125 }, "c", exercises)).toBeNull();
    expect(restForSet({ workoutExerciseId: "a", sec: 125 }, "b1", exercises)).toBeNull();
    expect(restForSet(null, "a", exercises)).toBeNull();
  });
});

describe("manualRest", () => {
  const ex = (
    id: string,
    restSec: number | null,
    sets: { warmup: boolean }[] = [],
    status = "planned"
  ) => ({ id, restSec, sets, status });
  const done = [{ warmup: false }];

  it("is null before anything is done", () => {
    expect(manualRest([[ex("a", 60)], [ex("b", 120)]])).toBeNull();
  });

  it("uses the rest of the last exercise done", () => {
    expect(manualRest([[ex("a", 60, done)], [ex("b", 120)]])).toEqual({
      cardIndex: 0,
      workoutExerciseId: "a",
      seconds: 60,
    });
  });

  it("uses a skipped exercise's rest when it comes after the one done", () => {
    expect(manualRest([[ex("a", 60, done)], [ex("b", 180, [], "skipped")], [ex("c", 90)]])).toEqual(
      { cardIndex: 1, workoutExerciseId: "b", seconds: 180 }
    );
  });

  it("ignores an exercise a guardrail skipped, but not one whose skip was undone", () => {
    const shield = (undone: boolean) => ({
      ...ex("b", 180, [], "skipped"),
      guardrail: JSON.stringify({
        actionIds: ["p"],
        plannedSetsBefore: 3,
        loadPct: null,
        noBump: false,
        added: false,
        skipped: true,
        undone,
      }),
    });
    expect(manualRest([[shield(false)], [ex("c", 90)]])).toBeNull();
    expect(manualRest([[ex("a", 60, done)], [shield(false)]])).toMatchObject({
      workoutExerciseId: "a",
    });
    expect(manualRest([[shield(true)]])).toMatchObject({ workoutExerciseId: "b" });
  });

  it("ignores warm-up sets", () => {
    expect(manualRest([[ex("a", 60, done)], [ex("b", 120, [{ warmup: true }])]])).toMatchObject({
      workoutExerciseId: "a",
    });
  });

  it("takes a superset's rest from its last member", () => {
    expect(manualRest([[ex("a", null, done), ex("b", 150)]])).toEqual({
      cardIndex: 0,
      workoutExerciseId: "b",
      seconds: 150,
    });
  });

  it("falls back to 90 s when the exercise has no rest", () => {
    expect(manualRest([[ex("a", null, done)]])).toMatchObject({ seconds: 90 });
  });
});

describe("restStart", () => {
  const now = new Date("2026-01-01T10:05:00.000Z");

  it("is now when no rest is running or kept", () => {
    expect(restStart(null, null, now)).toBe(now.toISOString());
  });

  it("keeps a running rest's start, so a restarted rest counts the whole time", () => {
    const running = { startedAt: "2026-01-01T10:03:00.000Z", endsAt: "2026-01-01T10:06:00.000Z" };
    expect(restStart(running, null, now)).toBe("2026-01-01T10:03:00.000Z");
  });

  it("keeps a finished rest's start when no set came after it", () => {
    const last = { workoutExerciseId: "a", sec: 210, startedAt: "2026-01-01T10:00:00.000Z" };
    expect(restStart(null, last, now)).toBe("2026-01-01T10:00:00.000Z");
  });

  it("works back from the seconds of a kept rest saved without a start", () => {
    expect(restStart(null, { workoutExerciseId: "a", sec: 60 }, now)).toBe(
      "2026-01-01T10:04:00.000Z"
    );
  });

  it("rested 3:30, tapped Rest again and shortened it to end 1 min later: 4:30 in all", () => {
    const last = { workoutExerciseId: "a", sec: 210, startedAt: "2026-01-01T10:00:00.000Z" };
    const startedAt = restStart(null, last, new Date("2026-01-01T10:03:30.000Z"));
    const timer = { startedAt, endsAt: "2026-01-01T10:04:30.000Z" };
    expect(restedSec(timer, new Date("2026-01-01T10:04:30.000Z"))).toBe(270);
  });
});
