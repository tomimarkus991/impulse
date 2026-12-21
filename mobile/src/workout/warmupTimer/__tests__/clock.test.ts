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
