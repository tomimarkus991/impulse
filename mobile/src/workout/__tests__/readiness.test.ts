import { describe, expect, it } from "@jest/globals";
import {
  DISMISSED_READINESS_MAX,
  parseDismissedReadiness,
  pushDismissedReadiness,
  READINESS,
  pillReadiness,
  readinessByEvent,
  readinessLevel,
  showReadiness,
  withReadinessLabel,
} from "../readiness";

const fresh = { status: "active", readiness: null };
const idle = { loggedSets: 0, dismissed: false, reopened: false };

describe("showReadiness", () => {
  it("shows on a new active workout", () => {
    expect(showReadiness(fresh, idle)).toBe(true);
  });
  it("hides after an answer, after ×, or once a set is logged", () => {
    expect(showReadiness({ ...fresh, readiness: 4 }, idle)).toBe(false);
    expect(showReadiness(fresh, { ...idle, dismissed: true })).toBe(false);
    expect(showReadiness(fresh, { ...idle, loggedSets: 1 })).toBe(false);
  });
  it("shows when reopened from the menu, even after an answer, × or a logged set", () => {
    expect(
      showReadiness({ ...fresh, readiness: 4 }, { loggedSets: 3, dismissed: true, reopened: true })
    ).toBe(true);
  });
  it("never shows on a finished workout, even reopened", () => {
    expect(showReadiness({ ...fresh, status: "finished" }, idle)).toBe(false);
    expect(showReadiness({ ...fresh, status: "finished" }, { ...idle, reopened: true })).toBe(
      false
    );
  });
});

describe("levels", () => {
  it("has five batteries, Wrecked to Fired up, filling up as they go", () => {
    expect(READINESS.map(r => r.label)).toEqual(["Wrecked", "Tired", "Okay", "Fresh", "Fired up"]);
    expect(READINESS.map(r => r.color)).toEqual([
      "#ff453a",
      "#ff9f0a",
      "#ffd60a",
      "#9be15d",
      "#30d158",
    ]);
    const fills = READINESS.map(r => r.fill);
    expect(fills).toEqual([...fills].sort((a, b) => a - b));
    expect(fills[4]).toBe(1);
  });
  it("finds a level by value", () => {
    expect(readinessLevel(4)?.label).toBe("Fresh");
    expect(readinessLevel(null)).toBeNull();
    expect(readinessLevel(9)).toBeNull();
  });
});

describe("dismissed list", () => {
  it("parses junk as empty", () => {
    expect(parseDismissedReadiness(null)).toEqual([]);
    expect(parseDismissedReadiness("nope")).toEqual([]);
    expect(parseDismissedReadiness('{"a":1}')).toEqual([]);
    expect(parseDismissedReadiness('["a",2,"b"]')).toEqual(["a", "b"]);
  });
  it("adds an id once, newest last", () => {
    expect(pushDismissedReadiness(["a", "b"], "a")).toEqual(["b", "a"]);
    expect(pushDismissedReadiness(["a"], "c")).toEqual(["a", "c"]);
  });
  it("keeps only the newest ones", () => {
    const many = Array.from({ length: DISMISSED_READINESS_MAX }, (_, i) => `w${i}`);
    const next = pushDismissedReadiness(many, "new");
    expect(next).toHaveLength(DISMISSED_READINESS_MAX);
    expect(next[0]).toBe("w1");
    expect(next.at(-1)).toBe("new");
  });
});

describe("calendar cards", () => {
  it("maps events to readiness, skipping workouts without an answer", () => {
    const map = readinessByEvent([
      { eventId: 1, readiness: 4 },
      { eventId: 2, readiness: null },
      { eventId: 3, readiness: 1 },
    ]);
    expect([...map]).toEqual([
      [1, 4],
      [3, 1],
    ]);
  });
  it("appends the readiness word to a card's label only when set", () => {
    expect(withReadinessLabel("Push, 45 min", 5)).toBe("Push, 45 min, readiness Fired up");
    expect(withReadinessLabel("Push", undefined)).toBe("Push");
    expect(withReadinessLabel("Push", 9)).toBe("Push");
  });
  it("shows the pill battery only when no outcome icon takes the corner", () => {
    expect(pillReadiness(null, 2)?.label).toBe("Tired");
    expect(pillReadiness("thermometer", 2)).toBeNull();
    expect(pillReadiness(null, undefined)).toBeNull();
  });
});
