import { describe, expect, it } from "@jest/globals";
import { parseAction, parseWeGuardrail, serializeFix, stripWatched } from "../actionJson";
import type { Watched } from "../index";
import type { SelectGuardrailAction } from "../../../db/types";
import type { Fix, Warning } from "../types";

const warning: Warning = {
  rule: "rampUp",
  key: "rampUp:w1",
  severity: "red",
  subject: "Comeback",
  title: "Back after 12 days",
  reason: "12 days off",
  level: 12,
  fix: { kind: "easeIn", step: 0 },
};
const row = (extra: Partial<SelectGuardrailAction> = {}): SelectGuardrailAction => ({
  id: "a1",
  key: "rampUp:w1",
  kind: "fix",
  fix: null,
  level: 12,
  createdAt: "2025-12-01T00:00:00.000Z",
  until: null,
  appliedWorkoutId: null,
  undoneAt: null,
  ...extra,
});

describe("stripWatched", () => {
  it("drops state and action", () => {
    const w: Watched = { ...warning, state: "queued", action: null };
    expect(stripWatched(w)).toEqual(warning);
  });
});

describe("serializeFix / parseAction", () => {
  it("round-trips the fix and its warning", () => {
    const fix: Fix = { kind: "easeIn", step: 1 };
    const a = parseAction(row({ fix: serializeFix(fix, warning) }));
    expect(a.fix).toEqual(fix);
    expect(a.warning).toEqual(warning);
  });

  it("round-trips easing a spot back in", () => {
    const fix: Fix = {
      kind: "easeSpot",
      exerciseIds: ["dip"],
      spot: { kind: "joint", part: "elbow", side: "left" },
      step: 2,
    };
    expect(parseAction(row({ fix: serializeFix(fix, warning) })).fix).toEqual(fix);
  });

  it("stores no state from a watched warning", () => {
    const w: Watched = { ...warning, state: "active", action: null };
    const json = JSON.parse(serializeFix({ kind: "lighter" }, w));
    expect(json.warning).not.toHaveProperty("state");
    expect(json.warning).not.toHaveProperty("action");
  });

  it("keeps a fix without a warning", () => {
    const fix: Fix = { kind: "cap", pattern: "vertical_pull", maxSets: 10, weekEnd: "2025-12-08" };
    const a = parseAction(row({ fix: serializeFix(fix, undefined) }));
    expect(a.fix).toEqual(fix);
    expect(a).not.toHaveProperty("warning");
  });

  it("reads a dismissal's null fix and the other columns", () => {
    const a = parseAction(row({ kind: "dismiss", until: "2025-12-08T00:00:00.000Z" }));
    expect(a).toEqual({
      id: "a1",
      key: "rampUp:w1",
      kind: "dismiss",
      fix: null,
      level: 12,
      createdAt: "2025-12-01T00:00:00.000Z",
      until: "2025-12-08T00:00:00.000Z",
      appliedWorkoutId: null,
      undoneAt: null,
    });
  });

  it("treats bad JSON or a fix without a kind as no fix", () => {
    expect(parseAction(row({ fix: "{" })).fix).toBeNull();
    expect(parseAction(row({ fix: "[]" })).fix).toBeNull();
    expect(parseAction(row({ fix: "3" })).fix).toBeNull();
    expect(parseAction(row({ fix: '{"step":1}' })).fix).toBeNull();
    expect(parseAction(row({ fix: '{"kind":2}' })).fix).toBeNull();
  });
});

describe("parseWeGuardrail", () => {
  it("reads JSON, null for none, bad or without an actionIds list", () => {
    expect(parseWeGuardrail(null)).toBeNull();
    expect(parseWeGuardrail("nope")).toBeNull();
    expect(parseWeGuardrail("null")).toBeNull();
    expect(parseWeGuardrail('{"actionIds":"a"}')).toBeNull();
    expect(parseWeGuardrail("[1]")).toBeNull();
    expect(parseWeGuardrail('{"actionIds":["a"],"undone":false}')).toEqual({
      actionIds: ["a"],
      undone: false,
    });
  });
});
