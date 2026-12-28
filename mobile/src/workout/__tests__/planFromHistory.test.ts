import { describe, expect, it } from "@jest/globals";
import type { LoadStyle } from "../../db/types";
import {
  estimateText,
  historySetText,
  historyStartKg,
  isComeback,
  planFromHistory,
  planHistory,
  testDrafts,
  testPlan,
} from "../planFromHistory";
import type { ProgressSet } from "../progress/types";

const TODAY = "2026-12-25";
const bands = new Map();

let n = 0;
const set = (
  startedAt: string,
  kg: number,
  reps: number,
  bodyweightKg: number | null = 80,
  workoutId = startedAt
): ProgressSet => ({
  setId: `s${n++}`,
  workoutId,
  exerciseId: "dip",
  startedAt: `${startedAt}T10:00:00.000Z`,
  source: "app",
  segments: [{ kind: "full", side: "both", reps, seconds: null, loadKg: kg, bands: [] }],
  bodyweightKg,
});

const bw: { loadStyle: LoadStyle; bands: typeof bands } = { loadStyle: "bodyweight", bands };
const ext: { loadStyle: LoadStyle; bands: typeof bands } = { loadStyle: "external", bands };

// Dips: +30 kg × 6 in March, +11 kg × 12 today
const dips = [set("2026-03-10", 30, 6), set("2026-12-25", 11, 12), set("2026-12-25", 11, 10)];

describe("planHistory", () => {
  it("finds the best set ever, the latest workout's best set and the 6-week estimate", () => {
    const h = planHistory(dips, bw, TODAY, 80);
    expect(h.best).toMatchObject({ kg: 30, reps: 6 });
    expect(h.now).toMatchObject({ kg: 11, reps: 12 });
    // (80 + 11) × (1 + 12 / 30)
    expect(h.estimate).toBeCloseTo(127.4);
    expect(h.bodyweightKg).toBe(80);
  });

  it("is thin with no set of 8 reps or fewer in the last 6 weeks", () => {
    expect(planHistory(dips, bw, TODAY, 80).thin).toBe(true);
    expect(planHistory([...dips, set("2026-12-20", 20, 8)], bw, TODAY, 80).thin).toBe(false);
    // 6 weeks back is out
    expect(
      planHistory([set("2026-11-13", 20, 5), set("2026-12-25", 11, 12)], bw, TODAY, 80).thin
    ).toBe(true);
  });

  it("has no estimate with no set in the last 6 weeks", () => {
    const h = planHistory([set("2026-03-10", 30, 6)], bw, TODAY, 80);
    expect(h.estimate).toBeNull();
    expect(h.thin).toBe(true);
  });

  it("fills bodyweight from earlier sets and from the latest set without one given", () => {
    const h = planHistory(
      [set("2026-12-20", 20, 5, 80), set("2026-12-22", 20, 5, null)],
      bw,
      TODAY,
      null
    );
    expect(h.bodyweightKg).toBe(80);
    expect(h.estimate).toBeCloseTo(100 * (1 + 5 / 30));
  });

  it("leaves bodyweight out on a weighted exercise", () => {
    expect(planHistory([set("2026-12-20", 40, 5)], ext, TODAY, 80).bodyweightKg).toBeNull();
  });
});

describe("history texts", () => {
  it("names a set with its month, the year when not this one", () => {
    const h = planHistory(dips, bw, TODAY, 80);
    expect(historySetText(h.best!, "bodyweight", TODAY)).toBe("+30 kg × 6 · Mar");
    expect(
      historySetText({ ...h.best!, startedAt: "2025-03-10T10:00:00Z" }, "external", TODAY)
    ).toBe("30 kg × 6 · Mar 2025");
  });

  it("shows the estimate as added kg on a bodyweight move", () => {
    expect(estimateText(planHistory(dips, bw, TODAY, 80), "bodyweight")).toBe("+47 kg");
    expect(
      estimateText(planHistory([set("2026-12-20", 40, 5)], ext, TODAY, null), "external")
    ).toBe("47 kg");
  });
});

describe("historyStartKg", () => {
  it("takes the kg for the bottom of the range stopping 2–3 short, rounded down to the step", () => {
    // 40 kg × 5 → 46.67; 8 + 2.5 reps → 46.67 / 1.35 = 34.6 → 32.5
    const h = planHistory([set("2026-12-20", 40, 5)], ext, TODAY, null);
    expect(historyStartKg(h, 8, 2.5, 20)).toBe(32.5);
  });

  it("subtracts bodyweight on a bodyweight move", () => {
    // (80 + 25) × (1 + 6 / 30) = 126 → / 1.35 = 93.3 → +13.3 → +12.5
    const h = planHistory([set("2026-12-20", 25, 6)], bw, TODAY, 80);
    expect(historyStartKg(h, 8, 2.5, 0)).toBe(12.5);
  });

  it("never goes below today's working kg", () => {
    const h = planHistory([set("2026-12-20", 25, 6)], bw, TODAY, 80);
    expect(historyStartKg(h, 8, 2.5, 20)).toBe(20);
  });

  it("is today's kg without an estimate", () => {
    const h = planHistory([], ext, TODAY, null);
    expect(historyStartKg(h, 8, 1, 7)).toBe(7);
  });
});

describe("planFromHistory", () => {
  const opts = { tendon: false, bodyweightKg: 80 };

  it("aims at the old best and climbs back a week a step when far below it", () => {
    // After a test: +27.5 × 6 → (107.5 × 1.2 = 129) / 1.35 = 95.6 → +15.6 → +15
    const h = planHistory([...dips, set("2026-12-25", 27.5, 6, 80, "test")], bw, TODAY, 80);
    const p = planFromHistory(h, {
      todayKg: 11,
      stepKg: 1,
      targetMin: 8,
      loadStyle: "bodyweight",
      opts,
    });
    expect(p.form).toEqual({ loadKg: 15, targetKg: 30, stepKg: 2.5, weeksPerStep: 1 });
    expect(p.reasons).toEqual({
      loadKg: "Your recent sets show you can handle this",
      targetKg: "Back to your best from Mar 2026",
      stepKg: "Small jumps: about 2.5% of you plus the kg",
      weeksPerStep: "You've done +30 kg before, so it comes back faster",
    });
  });

  it("keeps the 2-step rule and the normal pace with no higher best", () => {
    const h = planHistory([set("2026-12-20", 40, 5)], ext, TODAY, null);
    const p = planFromHistory(h, {
      todayKg: 30,
      stepKg: 2.5,
      targetMin: 8,
      loadStyle: "external",
      opts: { tendon: true },
    });
    expect(p.form).toEqual({ loadKg: 32.5, targetKg: 37.5, stepKg: 2.5, weeksPerStep: 4 });
    expect(p.reasons).toEqual({
      loadKg: "Your recent sets show you can handle this",
      targetKg: "A first goal, two steps above your start",
      stepKg: "The smallest jump set for this exercise",
      weeksPerStep: "Tendons get stronger slower than muscles",
    });
  });

  it("keeps the target a step above the start when the old best is barely higher", () => {
    // Now 30 × 8 → 38 → start 27.5; January 28.5 × 12 → 39.9 beats it, but is under a step up
    const h = planHistory(
      [set("2026-01-10", 28.5, 12), set("2026-12-20", 30, 8)],
      ext,
      TODAY,
      null
    );
    expect(h.oldBest).toMatchObject({ kg: 28.5 });
    const p = planFromHistory(h, {
      todayKg: 25,
      stepKg: 2.5,
      targetMin: 8,
      loadStyle: "external",
      opts: { tendon: true },
    });
    expect(p.form.loadKg).toBe(27.5);
    expect(p.form.targetKg).toBe(30);
  });

  it("takes the old 2-step prefill without history", () => {
    const p = planFromHistory(planHistory([], ext, TODAY, null), {
      todayKg: 8,
      stepKg: 1,
      targetMin: null,
      loadStyle: "external",
      opts: { tendon: true },
    });
    expect(p.form).toEqual({ loadKg: 8, targetKg: 10, stepKg: 1, weeksPerStep: 4 });
    expect(p.reasons.loadKg).toBe("What you lifted last workout");
  });
});

describe("isComeback", () => {
  it("ignores a best set inside the last 6 weeks: that is now, not a level to climb back to", () => {
    const h = planHistory([set("2026-12-20", 40, 5)], ext, TODAY, null);
    expect(h.best).toMatchObject({ kg: 40 });
    expect(h.oldBest).toBeNull();
    expect(isComeback(h, 30)).toBe(false);
  });

  it("ignores an older best the estimate beats", () => {
    const h = planHistory([set("2026-03-10", 30, 3), set("2026-12-20", 30, 8)], ext, TODAY, null);
    expect(h.oldBest).toBeNull();
  });

  it("is a start below 85% of the old best kg", () => {
    const h = planHistory([set("2026-03-10", 20, 5)], ext, TODAY, null);
    expect(isComeback(h, 16.5)).toBe(true);
    expect(isComeback(h, 17)).toBe(false);
    expect(isComeback(planHistory([], ext, TODAY, null), 5)).toBe(false);
  });
});

describe("testPlan", () => {
  it("warms up at about 45% and 75% for 3, then tests the estimated 5-rep kg", () => {
    // 127.4 / (1 + 5 / 30) = 109.2 → +29.2 → +27.5
    const t = testPlan(planHistory(dips, bw, TODAY, 80), 2.5, 11);
    expect(t).toEqual({
      warmups: [
        { kg: 10, reps: 3 },
        { kg: 20, reps: 3 },
      ],
      test: { kg: 27.5, reps: 5 },
    });
  });

  it("drops a weighted warm-up that rounds to 0 kg", () => {
    // 6 kg × 15 → 9 / 1.1667 = 7.7 → 7.5; 45% → 3.4 → 2.5; 75% → 5.6 → 5
    const t = testPlan(planHistory([set("2026-12-20", 6, 15)], ext, TODAY, null), 2.5, 0);
    expect(t?.warmups).toEqual([
      { kg: 2.5, reps: 3 },
      { kg: 5, reps: 3 },
    ]);
    const light = testPlan(planHistory([set("2026-12-20", 3, 15)], ext, TODAY, null), 2.5, 0);
    expect(light?.warmups).toEqual([]);
  });

  it("is null without an estimate", () => {
    expect(testPlan(planHistory([], bw, TODAY, 80), 2.5, 0)).toBeNull();
  });
});

describe("testDrafts", () => {
  const t = {
    warmups: [
      { kg: 0, reps: 3 },
      { kg: 10, reps: 3 },
    ],
    test: { kg: 20, reps: 5 },
  };

  it("plans the warm-ups and the test set, each side on a per-side move", () => {
    const d = testDrafts(t, true, 0);
    expect(d.warmups.map(w => [w.warmup, w.segments.map(s => [s.side, s.loadKg, s.reps])])).toEqual(
      [
        [
          true,
          [
            ["left", null, 3],
            ["right", null, 3],
          ],
        ],
        [
          true,
          [
            ["left", 10, 3],
            ["right", 10, 3],
          ],
        ],
      ]
    );
    expect(d.test.warmup).toBe(false);
    expect(d.test.segments.map(s => s.loadKg)).toEqual([20, 20]);
  });

  it("plans no warm-ups once a set is logged", () => {
    expect(testDrafts(t, false, 2).warmups).toEqual([]);
  });
});
