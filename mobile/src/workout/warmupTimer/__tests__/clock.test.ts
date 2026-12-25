import { describe, expect, it } from "@jest/globals";
import { buildSteps } from "../queue";
import {
  adjust,
  back,
  getReadyLeft,
  partAt,
  pause,
  resume,
  rightSeconds,
  skip,
  start,
  tick,
  wayAt,
} from "../clock";

const S = 1000;
// Füsio 2 × 10 s, then a side plank of 20 s in all: 10 s left, 3 s switch, 10 s right
const steps = buildSteps([
  { id: "a", exerciseId: "fysio", perSide: false, rowCount: 2, doneCount: 0, seconds: 10 },
  { id: "p", exerciseId: "plank", perSide: true, rowCount: 1, doneCount: 0, seconds: 20 },
]);
/** The plank's step starts at 10 + 5 + 10 + 5 = 30 s */
const PLANK = 30;

describe("the warm-up clock", () => {
  it("step → break → next step, logging the finished set", () => {
    const c = start(steps, 0);
    const t1 = tick(c, steps, 5, 10 * S);
    expect(t1.logs).toEqual([
      { workoutExerciseId: "a", setNumber: 1, sides: [{ side: "both", seconds: 10 }] },
    ]);
    expect(t1.state).toMatchObject({ phase: "break", key: "a:2", length: 5 });
    const t2 = tick(t1.state, steps, 5, 15 * S);
    expect(t2.state).toMatchObject({ phase: "step", key: "a:2", length: 10 });
    expect(t2.left).toBe(10);
  });

  it("a 0 s break goes straight on", () => {
    expect(tick(start(steps, 0), steps, 0, 10 * S).state).toMatchObject({
      phase: "step",
      key: "a:2",
    });
  });

  it("pause freezes, resume carries on where it was", () => {
    const p = pause(start(steps, 0), 4 * S);
    expect(tick(p, steps, 5, 100 * S).left).toBe(6);
    const r = resume(p, 100 * S);
    expect(tick(r, steps, 5, 103 * S).left).toBe(3);
  });

  it("catches up across several steps after a long gap, logging full times in order", () => {
    const t = tick(start(steps, 0), steps, 5, (PLANK + 1) * S);
    expect(t.logs.map(l => l.workoutExerciseId)).toEqual(["a", "a"]);
    expect(t.state).toMatchObject({ phase: "step", key: "p:1" });
    // 20 s and the 3 s switch, 1 s in
    expect(t.left).toBe(22);
  });

  it("a per-side step: left half, the switch, right half, logged once at the end", () => {
    const onPlank = tick(start(steps, 0), steps, 5, PLANK * S).state;
    expect(partAt(onPlank, 4)).toMatchObject({ part: "left", left: 6, ring: 0.4 });
    expect(partAt(onPlank, 11)).toMatchObject({ part: "switch", left: 2, ring: 1 });
    expect(partAt(onPlank, 16)).toMatchObject({ part: "right", left: 7, ring: 0.3 });
    const mid = tick(onPlank, steps, 5, (PLANK + 15) * S);
    expect(mid.logs).toEqual([]);
    const t = tick(onPlank, steps, 5, (PLANK + 23) * S);
    expect(t.logs).toEqual([
      {
        workoutExerciseId: "p",
        setNumber: 1,
        sides: [
          { side: "left", seconds: 10 },
          { side: "right", seconds: 10 },
        ],
      },
    ]);
    expect(t.state.phase).toBe("done");
  });

  it("an odd total gives the left side the extra second", () => {
    const odd = buildSteps([
      { id: "o", exerciseId: "plank", perSide: true, rowCount: 1, doneCount: 0, seconds: 45 },
    ]);
    const t = tick(start(odd, 0), odd, 5, 100 * S);
    expect(t.logs[0].sides).toEqual([
      { side: "left", seconds: 23 },
      { side: "right", seconds: 22 },
    ]);
  });

  it("a step that isn't per side is one part", () => {
    expect(partAt(start(steps, 0), 2.5)).toMatchObject({ part: "both", left: 8, ring: 0.25 });
  });

  it("skip on a per-side step skips the whole set", () => {
    const onPlank = tick(start(steps, 0), steps, 5, (PLANK + 15) * S).state;
    const s = skip(onPlank, steps, 5, (PLANK + 15) * S);
    expect(s.skipped).toBe("p");
    expect(s.state.phase).toBe("done");
  });

  it("skip in a break starts the next step now", () => {
    const inBreak = tick(start(steps, 0), steps, 5, 11 * S).state;
    const s = skip(inBreak, steps, 5, 12 * S);
    expect(s.skipped).toBeNull();
    expect(s.state).toMatchObject({ phase: "step", key: "a:2", phaseStart: 12 * S });
  });

  it("± 5 s: never under 5 s in total, never under 1 s left; nothing in a break", () => {
    const c = start(steps, 0);
    expect(adjust(c, 5, 0).length).toBe(15);
    expect(adjust(adjust(c, -5, 0), -5, 0).length).toBe(5);
    // 8 s in, 10 s long: −5 s would leave −3 s, so it stops at 1 s left
    expect(adjust(c, -5, 8 * S).length).toBe(9);
    const inBreak = tick(c, steps, 5, 11 * S).state;
    expect(adjust(inBreak, 5, 11 * S)).toBe(inBreak);
  });

  it("± 5 s on the left side moves the halves; on the right side the left stays as it ran", () => {
    const onPlank = tick(start(steps, 0), steps, 5, PLANK * S).state;
    // 2 s into the left: 25 s in all, 13 left / 12 right
    const more = adjust(onPlank, 5, (PLANK + 2) * S);
    expect(more).toMatchObject({ length: 25, leftSeconds: null });
    // 8 s into the left of 10: −5 s would end the left side, so it keeps a second of it
    expect(adjust(onPlank, -5, (PLANK + 8) * S).length).toBe(17);
    // 5 s into the right (10 + 3 + 5 = 18 s in): the left's 10 s is kept, the right gets +5 s
    const right = adjust(onPlank, 5, (PLANK + 18) * S);
    expect(right).toMatchObject({ length: 25, leftSeconds: 10 });
    expect(partAt(right, 18)).toMatchObject({ part: "right", left: 10 });
    // −5 s there would leave 0 s: it stops at 1 s left of the right
    expect(adjust(onPlank, -5, (PLANK + 18) * S)).toMatchObject({ length: 16, leftSeconds: 10 });
    const t = tick(right, steps, 5, (PLANK + 100) * S);
    expect(t.logs[0].sides).toEqual([
      { side: "left", seconds: 10 },
      { side: "right", seconds: 15 },
    ]);
  });

  it("a per-side step's right side, for the Next card's Switch sides", () => {
    const onPlank = tick(start(steps, 0), steps, 5, PLANK * S).state;
    expect(rightSeconds(onPlank)).toBe(10);
    // +5 s on the right side goes to the right
    expect(rightSeconds(adjust(onPlank, 5, (PLANK + 18) * S))).toBe(15);
    // A one-sided step and a break have none
    expect(rightSeconds(start(steps, 0))).toBeNull();
    expect(rightSeconds(tick(start(steps, 0), steps, 5, 10 * S).state)).toBeNull();
  });

  it("the end", () => {
    expect(tick(start(steps, 0), steps, 5, 1000 * S).state.phase).toBe("done");
  });

  it("⏮ more than 3 s in restarts the step; in the first 3 s it goes to the step before", () => {
    const second = tick(start(steps, 0), steps, 5, 15 * S).state;
    expect(second).toMatchObject({ phase: "step", key: "a:2" });
    expect(back(second, steps, 19 * S)).toMatchObject({
      phase: "step",
      key: "a:2",
      phaseStart: 19 * S,
    });
    expect(back(second, steps, 17 * S)).toMatchObject({
      phase: "step",
      key: "a:1",
      phaseStart: 17 * S,
    });
  });

  it("⏮ in a break replays the step that just ended; on the first step it restarts", () => {
    const inBreak = tick(start(steps, 0), steps, 5, 12 * S).state;
    expect(back(inBreak, steps, 12 * S)).toMatchObject({ phase: "step", key: "a:1", length: 10 });
    expect(back(start(steps, 0), steps, 1 * S)).toMatchObject({ key: "a:1", phaseStart: 1 * S });
  });

  it("⏮ while paused stays paused, at the start of its step", () => {
    const p = pause(tick(start(steps, 0), steps, 5, 15 * S).state, 20 * S);
    const b = back(p, steps, 30 * S);
    expect(b).toMatchObject({ key: "a:2", pausedAt: 20 * S, phaseStart: 20 * S });
    expect(tick(b, steps, 5, 30 * S).left).toBe(10);
  });

  it("the 3 · 2 · 1 before a resume: 3 at once, then 2 and 1, then 0 when it plays", () => {
    expect(getReadyLeft(1000, 1000)).toBe(3);
    expect(getReadyLeft(1000, 1999)).toBe(3);
    expect(getReadyLeft(1000, 2000)).toBe(2);
    expect(getReadyLeft(1000, 3500)).toBe(1);
    expect(getReadyLeft(1000, 4000)).toBe(0);
    expect(getReadyLeft(1000, 9000)).toBe(0);
  });
});

describe("a both-ways drill (circles one way, then the other)", () => {
  // 30 s Wrist Circles: 15 s one way, then 15 s the other way
  const circles = start(
    buildSteps([
      { id: "w", exerciseId: "wrist", perSide: false, rowCount: 1, doneCount: 0, seconds: 30 },
    ]),
    0
  );

  it("counts the first half down on its own ring, with the other half next", () => {
    expect(wayAt(partAt(circles, 6))).toMatchObject({
      way: "one",
      turning: false,
      left: 9,
      ring: 0.4,
      length: 15,
      otherSec: 15,
    });
    expect(wayAt(partAt(circles, 14.5))).toMatchObject({ way: "one", left: 1 });
  });

  it("flashes the change of direction for 2 s, then runs the second half's ring", () => {
    expect(wayAt(partAt(circles, 15))).toMatchObject({
      way: "other",
      turning: true,
      left: 15,
      ring: 0,
    });
    expect(wayAt(partAt(circles, 16.9))).toMatchObject({ turning: true });
    expect(wayAt(partAt(circles, 17))).toMatchObject({ way: "other", turning: false, left: 13 });
    expect(wayAt(partAt(circles, 19.5))!.ring).toBeCloseTo(0.3);
  });

  it("splits each side of a per-side drill, and gives the odd second to the first way", () => {
    // Plank stands in for Ankle Circles: 10 s left side, the switch, 10 s right side
    const onPlank = start(steps.slice(2), 0);
    expect(wayAt(partAt(onPlank, 4))).toMatchObject({ way: "one", left: 1, length: 5 });
    expect(wayAt(partAt(onPlank, 11))).toBeNull();
    expect(wayAt(partAt(onPlank, 19))).toMatchObject({ way: "other", turning: true, left: 4 });
    const odd = start(
      buildSteps([
        { id: "o", exerciseId: "x", perSide: false, rowCount: 1, doneCount: 0, seconds: 7 },
      ]),
      0
    );
    expect(wayAt(partAt(odd, 0))).toMatchObject({ length: 4, otherSec: 3 });
  });

  describe("− / + 5 s goes to the half running", () => {
    const wayOf = (c: typeof circles, at: number) => wayAt(partAt(c, at), c.firstWay);

    it("moves the first half's countdown by the full 5 s and keeps the second half", () => {
      const more = adjust(circles, 5, 6 * S, true);
      expect(more.length).toBe(35);
      expect(wayOf(more, 6)).toMatchObject({ way: "one", left: 14, length: 20, otherSec: 15 });
      const less = adjust(circles, -5, 6 * S, true);
      expect(wayOf(less, 6)).toMatchObject({ way: "one", left: 4, length: 10, otherSec: 15 });
    });

    it("moves the second half's countdown by 5 s and never turns back to the first way", () => {
      const more = adjust(circles, 5, 20 * S, true);
      expect(wayOf(more, 20)).toMatchObject({ way: "other", left: 15, length: 20 });
      const less = adjust(circles, -5, 20 * S, true);
      expect(wayOf(less, 20)).toMatchObject({ way: "other", left: 5, length: 10 });
    });

    it("keeps 1 s left in the half running", () => {
      const less = adjust(circles, -5, 12 * S, true);
      expect(wayOf(less, 12)).toMatchObject({ way: "one", left: 1, otherSec: 15 });
    });

    it("splits the next side afresh on a per-side drill", () => {
      // 10 s each side. Both sides share +5 s (left 13, right 12), and the left side's 3 s go
      // to the way running: 8 s one way, then 5 s the other
      const onPlank = start(steps.slice(2), 0);
      const more = adjust(onPlank, 5, 1 * S, true);
      expect(wayOf(more, 1)).toMatchObject({ way: "one", left: 7, length: 8, otherSec: 5 });
      expect(wayOf(more, 9)).toMatchObject({ way: "other", length: 5 });
      // The right side (after the 13 s left side and the switch) splits its 12 s in two
      const rightStart = 13 + more.gap!;
      expect(wayOf(more, rightStart)).toMatchObject({ way: "one", length: 6, otherSec: 6 });
    });

    it("leaves a drill that goes one way to the plain − / +", () => {
      expect(adjust(circles, 5, 6 * S)).toEqual(adjust(circles, 5, 6 * S, false));
      expect(adjust(circles, 5, 6 * S).firstWay ?? null).toBeNull();
    });
  });

  it("has no ways in a break", () => {
    const rest = tick(start(steps, 0), steps, 5, 10 * S).state;
    expect(wayAt(partAt(rest, 1))).toBeNull();
  });
});

describe("a per-side step's own switch", () => {
  const sided = (switchSec: number) =>
    buildSteps([
      {
        id: "s",
        exerciseId: "ankle",
        perSide: true,
        rowCount: 1,
        doneCount: 0,
        seconds: 20,
        switchSec,
      },
    ]);

  it("a 1 s switch: left 10 s, switch 1 s, right from 11 s, logged at 21 s", () => {
    const steps1 = sided(1);
    const c = start(steps1, 0);
    expect(c.gap).toBe(1);
    expect(partAt(c, 9.5)).toMatchObject({ part: "left" });
    expect(partAt(c, 10.5)).toMatchObject({ part: "switch", left: 1 });
    expect(partAt(c, 11)).toMatchObject({ part: "right", left: 10 });
    expect(tick(c, steps1, 5, 20.9 * S).logs).toEqual([]);
    expect(tick(c, steps1, 5, 21 * S).logs).toEqual([
      {
        workoutExerciseId: "s",
        setNumber: 1,
        sides: [
          { side: "left", seconds: 10 },
          { side: "right", seconds: 10 },
        ],
      },
    ]);
  });

  it("a 5 s switch: the switch counts down 5 → 1, the right side starts at 15 s", () => {
    const steps5 = sided(5);
    const c = start(steps5, 0);
    expect(c.gap).toBe(5);
    expect(partAt(c, 10)).toMatchObject({ part: "switch", left: 5 });
    expect(partAt(c, 14.5)).toMatchObject({ part: "switch", left: 1 });
    expect(partAt(c, 15)).toMatchObject({ part: "right", left: 10 });
    expect(tick(c, steps5, 5, 25 * S).logs).toHaveLength(1);
  });

  it("a saved state keeps its own gap: an old 3 s one still plays as saved", () => {
    const steps1 = sided(1);
    const saved = { ...start(steps1, 0), gap: 3 };
    expect(partAt(saved, 12.5)).toMatchObject({ part: "switch" });
    expect(tick(saved, steps1, 5, 23 * S).logs).toHaveLength(1);
  });
});
