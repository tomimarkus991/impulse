import { describe, expect, it } from "@jest/globals";
import { buildSteps } from "../queue";
import { adjust, pause, resume, skip, start, tick } from "../clock";

const S = 1000;
const steps = buildSteps([
  { id: "a", exerciseId: "fysio", perSide: false, rowCount: 2, doneCount: 0, seconds: 10 },
  { id: "p", exerciseId: "plank", perSide: true, rowCount: 1, doneCount: 0, seconds: 20 },
]);

describe("the warm-up clock", () => {
  it("step → break → next step, logging the finished set", () => {
    const c = start(steps, 0);
    const t1 = tick(c, steps, 5, 10 * S);
    expect(t1.logs).toEqual([{ workoutExerciseId: "a", sides: [{ side: "both", seconds: 10 }] }]);
    expect(t1.state).toMatchObject({ phase: "break", key: "a:2:both", length: 5 });
    const t2 = tick(t1.state, steps, 5, 15 * S);
    expect(t2.state).toMatchObject({ phase: "step", key: "a:2:both", length: 10 });
    expect(t2.left).toBe(10);
  });

  it("a 0 s break goes straight on", () => {
    expect(tick(start(steps, 0), steps, 0, 10 * S).state).toMatchObject({ phase: "step", key: "a:2:both" });
  });

  it("pause freezes, resume carries on where it was", () => {
    const p = pause(start(steps, 0), 4 * S);
    expect(tick(p, steps, 5, 100 * S).left).toBe(6);
    const r = resume(p, 100 * S);
    expect(tick(r, steps, 5, 103 * S).left).toBe(3);
  });

  it("catches up across several steps after a long gap, logging full times in order", () => {
    // 10 + 5 + 10 + 5 + 20 (left) + 5 = 55 s: right side running, 1 s in
    const t = tick(start(steps, 0), steps, 5, 56 * S);
    expect(t.logs.map(l => l.workoutExerciseId)).toEqual(["a", "a"]);
    expect(t.state).toMatchObject({ phase: "step", key: "p:1:right", leftSeconds: 20 });
    expect(t.left).toBe(19);
  });

  it("a per-side set logs both sides when the right ends", () => {
    const t = tick(start(steps, 0), steps, 5, 80 * S);
    expect(t.logs.at(-1)).toEqual({
      workoutExerciseId: "p",
      sides: [{ side: "left", seconds: 20 }, { side: "right", seconds: 20 }],
    });
    expect(t.state.phase).toBe("done");
  });

  it("skip on the right side skips the set and drops the left", () => {
    const onRight = tick(start(steps, 0), steps, 5, 56 * S).state;
    const s = skip(onRight, steps, 5, 57 * S);
    expect(s.skipped).toBe("p");
    expect(s.state.phase).toBe("done");
  });

  it("skip on the left side skips the right side too", () => {
    const onLeft = tick(start(steps, 0), steps, 5, 31 * S).state;
    expect(onLeft).toMatchObject({ phase: "step", key: "p:1:left" });
    const s = skip(onLeft, steps, 5, 32 * S);
    expect(s.skipped).toBe("p");
    expect(s.state.phase).toBe("done");
  });

  it("skip in a break starts the next step now", () => {
    const inBreak = tick(start(steps, 0), steps, 5, 11 * S).state;
    const s = skip(inBreak, steps, 5, 12 * S);
    expect(s.skipped).toBeNull();
    expect(s.state).toMatchObject({ phase: "step", key: "a:2:both", phaseStart: 12 * S });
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

  it("the end", () => {
    expect(tick(start(steps, 0), steps, 5, 1000 * S).state.phase).toBe("done");
  });

  it("restored from saved state, the right side still logs the left's seconds", () => {
    // The left side was made 25 s with +5 s, then the state was saved while the right ran
    const onRight = tick(start(steps, 0), steps, 5, 56 * S).state;
    const saved = JSON.parse(JSON.stringify({ ...onRight, leftSeconds: 25 }));
    const t = tick(saved, steps, 5, 200 * S);
    expect(t.logs.at(-1)!.sides[0]).toEqual({ side: "left", seconds: 25 });
  });
});
