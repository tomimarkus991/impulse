import { describe, expect, it } from "@jest/globals";
import {
  retargetRows,
  shortTarget,
  targetHint,
  targetHintLine,
  targetHintText,
  type OtherTarget,
} from "../targetHint";
import { rowKind } from "../timedRows";
import type { SetDraft } from "../types";

const own = {
  targetMin: 6,
  targetMax: 6,
  targetChangedAt: "2026-12-01T10:00:00.000Z",
  targetHintSeenAt: null,
};
const other = (over: Partial<OtherTarget>): OtherTarget => ({
  presetId: 2,
  presetTitle: "Push",
  targetMin: 20,
  targetMax: 20,
  targetChangedAt: "2026-12-08T10:00:00.000Z",
  ...over,
});

describe("targetHint", () => {
  it("offers a newer, higher target from another routine", () => {
    expect(targetHint("reps", own, [other({})])).toEqual({
      presetTitle: "Push",
      targetMin: 20,
      targetMax: 20,
      changedAt: "2026-12-08T10:00:00.000Z",
      direction: "up",
    });
  });

  it("says down when the other routine lowered it", () => {
    expect(targetHint("reps", own, [other({ targetMin: 4, targetMax: 4 })])?.direction).toBe(
      "down"
    );
  });

  it("compares the top of a range first, then the bottom", () => {
    const range = { ...own, targetMin: 8, targetMax: 12 };
    expect(targetHint("reps", range, [other({ targetMin: 10, targetMax: 12 })])?.direction).toBe(
      "up"
    );
    expect(targetHint("reps", range, [other({ targetMin: 6, targetMax: 15 })])?.direction).toBe(
      "up"
    );
    expect(targetHint("reps", range, [other({ targetMin: 8, targetMax: 999 })])?.direction).toBe(
      "up"
    );
  });

  it("stays quiet when the other change is older than this routine's own", () => {
    expect(targetHint("reps", own, [other({ targetChangedAt: "2026-11-30T10:00:00.000Z" })])).toBe(
      null
    );
  });

  it("treats a target never changed as older than any change", () => {
    expect(targetHint("reps", { ...own, targetChangedAt: null }, [other({})])).not.toBe(null);
  });

  it("ignores another routine that has no change date", () => {
    expect(targetHint("reps", own, [other({ targetChangedAt: null })])).toBe(null);
  });

  it("stays quiet once Keep dismissed that change, and comes back for a later one", () => {
    const kept = { ...own, targetHintSeenAt: "2026-12-08T10:00:00.000Z" };
    expect(targetHint("reps", kept, [other({})])).toBe(null);
    expect(
      targetHint("reps", kept, [other({ targetChangedAt: "2026-12-09T10:00:00.000Z" })])
    ).not.toBe(null);
  });

  it("follows the latest change only: quiet when it matches this routine", () => {
    expect(
      targetHint("reps", own, [
        other({ presetTitle: "Legs", targetChangedAt: "2026-12-05T10:00:00.000Z" }),
        other({ targetMin: 6, targetMax: 6, targetChangedAt: "2026-12-09T10:00:00.000Z" }),
      ])
    ).toBe(null);
  });

  it("picks the newest of several changes", () => {
    expect(
      targetHint("reps", own, [
        other({ presetTitle: "Legs", targetMin: 10, targetMax: 10 }),
        other({ targetMin: 12, targetMax: 12, targetChangedAt: "2026-12-09T10:00:00.000Z" }),
      ])?.targetMin
    ).toBe(12);
  });

  it("ignores another routine without a target", () => {
    expect(targetHint("reps", own, [other({ targetMin: null, targetMax: null })])).toBe(null);
  });

  it("works for holds and skips km and minutes", () => {
    const hold = { ...own, targetMin: 30, targetMax: 30 };
    expect(targetHint("time", hold, [other({ targetMin: 45, targetMax: 45 })])?.direction).toBe(
      "up"
    );
    expect(targetHint("distance", hold, [other({ targetMin: 45, targetMax: 45 })])).toBe(null);
    expect(targetHint("duration", hold, [other({ targetMin: 45, targetMax: 45 })])).toBe(null);
  });
});

const set = (reps: number | null, seconds: number | null = null, loadKg = 10): SetDraft => ({
  warmup: false,
  segments: [{ kind: "full", side: "both", reps, seconds, loadKg, bands: [] }],
});

describe("retargetRows", () => {
  it("puts the new reps on every row and keeps the rest of each set", () => {
    expect(retargetRows([set(6), set(6)], "reps", false, 20, 20)).toEqual([set(20), set(20)]);
  });

  it("starts from the bottom of a range", () => {
    expect(retargetRows([set(6)], "reps", false, 12, 15)).toEqual([set(12)]);
  });

  it("sets the seconds of a hold", () => {
    expect(retargetRows([set(null, 30)], "time", false, 45, 45)).toEqual([set(null, 45)]);
  });

  it("leaves partials and negatives alone", () => {
    const drop: SetDraft = {
      warmup: false,
      segments: [
        { kind: "full", side: "both", reps: 6, seconds: null, loadKg: 10, bands: [] },
        { kind: "partial", side: "both", reps: 4, seconds: null, loadKg: 10, bands: [] },
      ],
    };
    expect(retargetRows([drop], "reps", false, 20, 20)[0].segments.map(s => s.reps)).toEqual([
      20, 4,
    ]);
  });

  it("fills an empty row with the plain target set", () => {
    expect(retargetRows([null], "reps", false, 20, 20)[0].segments[0].reps).toBe(20);
  });

  it("leaves rows as they are for a max target", () => {
    expect(retargetRows([set(6)], "reps", false, null, 999)).toEqual([set(6)]);
  });
});

describe("wording", () => {
  const hint = {
    presetTitle: "Push",
    targetMin: 20,
    targetMax: 20,
    changedAt: "2026-12-08T10:00:00.000Z",
    direction: "up" as const,
  };

  it("names the routine, the target and the day", () => {
    expect(targetHintText("reps", hint)).toBe("You raised this to 20 reps in Push on 8 Dec.");
    expect(
      targetHintText("time", { ...hint, targetMin: 30, targetMax: 45, direction: "down" })
    ).toBe("You lowered this to 30–45 s in Push on 8 Dec.");
  });

  it("has a shorter line for the routine editor", () => {
    expect(targetHintLine("reps", hint)).toBe("↑ 20 reps in Push since 8 Dec");
  });

  it("puts the bare number on the buttons", () => {
    expect(shortTarget("reps", 6, 6)).toBe("6");
    expect(shortTarget("reps", 12, 15)).toBe("12–15");
    expect(shortTarget("reps", 8, 999)).toBe("8–max");
    expect(shortTarget("time", 45, 45)).toBe("45 s");
  });
});

describe("a timed row's hint", () => {
  // The routine editor reads a row's kind with rowKind: a reps drill on the warm-up timer is a hold
  const hint = {
    presetTitle: "Push",
    targetMin: 30,
    targetMax: 30,
    changedAt: "2026-12-28T10:00:00.000Z",
    direction: "up" as const,
  };

  it("says seconds, not reps", () => {
    const kind = rowKind("reps", true);
    expect(targetHintLine(kind, hint)).toMatch(/^↑ 30 s in Push since /);
    expect(shortTarget(kind, hint.targetMin, hint.targetMax)).toBe("30 s");
  });
});
