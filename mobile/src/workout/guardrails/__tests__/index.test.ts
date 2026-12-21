import { describe, expect, it } from "@jest/globals";
import { allWarnings, isLive, watchList } from "../index";
import type { Fix, GuardrailAction, Warning } from "../types";
import { set } from "../../../test/guardrailSets";

const NOW = new Date(2025, 11, 10, 12);
const warning = (key: string, extra: Partial<Warning> = {}): Warning => ({
  rule: "volume",
  key,
  severity: "amber",
  subject: key,
  title: key,
  reason: "",
  level: 40,
  fix: null,
  ...extra,
});
const action = (key: string, extra: Partial<GuardrailAction> = {}): GuardrailAction => ({
  id: `a-${key}`,
  key,
  kind: "fix",
  fix: { kind: "lighter" },
  level: 40,
  createdAt: new Date(2025, 11, 9).toISOString(),
  until: null,
  appliedWorkoutId: null,
  undoneAt: null,
  ...extra,
});
const days = (n: number) => new Date(NOW.getTime() + n * 86_400_000).toISOString();

describe("allWarnings", () => {
  it("sorts red, amber, blue, then by level", () => {
    const sets = [
      ...Array.from({ length: 3 }, () => set("a", "pull", 2025, 11, 1)),
      set("b", "pull", 2025, 11, 20),
    ];
    const ws = allWarnings({
      sets,
      exercises: new Map(),
      outcomes: [],
      pain: [
        {
          date: "2025-12-08",
          kind: "joint",
          part: "elbow",
          side: "left",
          score: 7,
          reason: null,
          workoutId: null,
          exerciseId: null,
        },
      ],
      now: NOW,
    });
    expect(ws.map(w => w.rule)).toEqual(["pain", "rampUp"]);
  });
});

describe("isLive", () => {
  it("a queued fix is live; an undone one isn't", () => {
    expect(isLive(action("k"), NOW)).toBe(true);
    expect(isLive(action("k", { undoneAt: days(-1) }), NOW)).toBe(false);
  });
  it("a queued cap is live for 7 days after it was queued, past its week's end", () => {
    // Tapped on a Sunday evening, its week ends that midnight: Monday's workout still gets it
    const cap: Fix = { kind: "cap", pattern: "p", maxSets: 3, weekEnd: days(-1) };
    expect(isLive(action("k", { fix: cap, createdAt: days(-1.2) }), NOW)).toBe(true);
    expect(isLive(action("k", { fix: cap, createdAt: days(-6) }), NOW)).toBe(true);
    expect(isLive(action("k", { fix: cap, createdAt: days(-8) }), NOW)).toBe(false);
  });
  it("a queued pain skip is live for 14 days after it was queued", () => {
    const skip: Fix = {
      kind: "skip",
      exerciseIds: ["dip"],
      spot: { kind: "joint", part: "elbow", side: null },
    };
    expect(isLive(action("k", { fix: skip, createdAt: days(-13) }), NOW)).toBe(true);
    expect(isLive(action("k", { fix: skip, createdAt: days(-15) }), NOW)).toBe(false);
  });
  it("an applied ease in is live until its last step", () => {
    const ease = (step: number) =>
      action("k", { fix: { kind: "easeIn", step }, appliedWorkoutId: "w" });
    expect(isLive(ease(1), NOW)).toBe(true);
    expect(isLive(ease(2), NOW)).toBe(false);
  });
  it("an ease back in is live until its third step, queued for 14 days", () => {
    const ease = (step: number, extra = {}) =>
      action("k", {
        fix: {
          kind: "easeSpot",
          exerciseIds: ["dip"],
          spot: { kind: "joint", part: "elbow", side: null },
          step,
        },
        ...extra,
      });
    expect(isLive(ease(1, { createdAt: days(-13) }), NOW)).toBe(true);
    expect(isLive(ease(1, { createdAt: days(-15) }), NOW)).toBe(false);
    expect(isLive(ease(2, { appliedWorkoutId: "w", createdAt: days(-30) }), NOW)).toBe(true);
    expect(isLive(ease(3, { appliedWorkoutId: "w" }), NOW)).toBe(false);
  });
  it("an applied deload is live until its end; an applied lighter day isn't", () => {
    const deload = (until: string) =>
      action("k", { fix: { kind: "deload", until }, appliedWorkoutId: "w" });
    expect(isLive(deload(days(3)), NOW)).toBe(true);
    expect(isLive(deload(days(-1)), NOW)).toBe(false);
    expect(isLive(action("k", { appliedWorkoutId: "w" }), NOW)).toBe(false);
  });
  it("a dismissal is never live", () => {
    expect(isLive(action("k", { kind: "dismiss", fix: null, until: days(3) }), NOW)).toBe(false);
  });
});

describe("watchList", () => {
  it("is open, queued or active by the live fix", () => {
    const list = watchList(
      [warning("open"), warning("queued"), warning("active")],
      [
        action("queued"),
        action("active", { fix: { kind: "easeIn", step: 1 }, appliedWorkoutId: "w" }),
      ],
      NOW
    );
    expect(list.map(w => [w.key, w.state, w.action?.id ?? null])).toEqual([
      ["open", "open", null],
      ["queued", "queued", "a-queued"],
      ["active", "active", "a-active"],
    ]);
  });
  it("hides a dismissed warning until the dismissal ends, and shows it again when worse", () => {
    const dismiss = (until: string) => action("k", { kind: "dismiss", fix: null, until });
    expect(watchList([warning("k")], [dismiss(days(3))], NOW)).toEqual([]);
    expect(watchList([warning("k")], [dismiss(days(-1))], NOW)).toHaveLength(1);
    expect(watchList([warning("k", { level: 41 })], [dismiss(days(3))], NOW)).toHaveLength(1);
  });
  it("keeps a dropped-out dismissal for its 7 days though the days since keep growing", () => {
    // Dismissed at 43 days since; a day later it is 44, which is not worse
    const dismiss = action("d", { kind: "dismiss", fix: null, level: 43, until: days(6) });
    const dropped = warning("d", { rule: "droppedOut", severity: "blue", level: 44 });
    expect(watchList([dropped], [dismiss], NOW)).toEqual([]);
    expect(watchList([dropped], [{ ...dismiss, until: days(-1) }], NOW)).toHaveLength(1);
  });
  it("hides a removed exercise until it is done again", () => {
    // Removed yesterday at 43 days since: still the same last time at 44 today
    const removed = action("d", { kind: "dismiss", fix: null, level: 43, until: null });
    const dropped = (level: number) =>
      warning("d", { rule: "droppedOut", severity: "blue", level });
    expect(watchList([dropped(44)], [removed], NOW)).toEqual([]);
    expect(watchList([dropped(90)], [removed], NOW)).toEqual([]);
    // Done again 20 days later and dropped out again: a newer last time, so it warns
    expect(watchList([dropped(21)], [removed], NOW)).toHaveLength(1);
  });
  it("never hides other rules with an endless dismissal", () => {
    const removed = action("k", { kind: "dismiss", fix: null, until: null });
    expect(watchList([warning("k")], [removed], NOW)).toHaveLength(1);
  });
  it("still shows a live ease in whose ramp-up stopped firing, from its saved warning", () => {
    const saved = warning("rampUp:a", { rule: "rampUp", title: "Back after 9 days off" });
    const list = watchList(
      [],
      [
        action("rampUp:a", {
          fix: { kind: "easeIn", step: 1 },
          appliedWorkoutId: "w",
          warning: saved,
        }),
      ],
      NOW
    );
    expect(list).toEqual([{ ...saved, state: "active", action: expect.anything() }]);
  });
  it("doesn't bring back a warning that stopped firing once its fix is done", () => {
    const saved = warning("rampUp:a", { rule: "rampUp" });
    expect(
      watchList(
        [],
        [
          action("rampUp:a", {
            fix: { kind: "easeIn", step: 2 },
            appliedWorkoutId: "w",
            warning: saved,
          }),
        ],
        NOW
      )
    ).toEqual([]);
  });
  it("sorts a saved warning in with the others and shows a key once", () => {
    const saved = warning("rampUp:a", { rule: "rampUp", severity: "amber", level: 9 });
    const live = (id: string) =>
      action("rampUp:a", {
        id,
        fix: { kind: "easeIn", step: 1 },
        appliedWorkoutId: "w",
        warning: saved,
      });
    const list = watchList(
      [warning("pain", { severity: "red", level: 5 }), warning("drop", { severity: "blue" })],
      [live("x"), live("y")],
      NOW
    );
    expect(list.map(w => [w.key, w.action?.id ?? null])).toEqual([
      ["pain", null],
      ["rampUp:a", "x"],
      ["drop", null],
    ]);
  });
});
