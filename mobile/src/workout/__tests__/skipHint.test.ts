import { describe, expect, it } from "@jest/globals";
import {
  EMPTY_SKIP_HINT,
  markShown,
  markStopped,
  markSwipeSkip,
  skipHintPhase,
  type SkipHintState,
} from "../skipHint";

/** Noon UTC, `n` days after 2026-12-01 */
const day = (n: number) => new Date(Date.UTC(2026, 11, 1 + n, 12));

/** Opens workout `id` on day `n` and lets the caption show: its phase, and the state after */
const visit = (s: SkipHintState, id: string, n: number) => {
  const phase = skipHintPhase(s, id, day(n));
  return { phase, state: markShown(s, phase, id, day(n)) };
};

/** The first run stopped by ✕ in w1 on day 0 */
const stoppedInW1 = () => markStopped(visit(EMPTY_SKIP_HINT, "w1", 0).state, "first", "w1", day(0));

describe("skipHintPhase and the marks", () => {
  it("shows in 3 workouts, then stops in the 3rd", () => {
    let s = EMPTY_SKIP_HINT;
    ["w1", "w2", "w3"].forEach((id, i) => {
      const v = visit(s, id, i);
      expect(v.phase).toBe("first");
      s = v.state;
    });
    expect(s).toEqual({
      ...EMPTY_SKIP_HINT,
      shownIn: ["w1", "w2", "w3"],
      stoppedAt: day(2).toISOString(),
      stoppedIn: "w3",
    });
    expect(skipHintPhase(s, "w4", day(3))).toBeNull();
    // Reopening the 3rd shows nothing: the first run has stopped
    expect(skipHintPhase(s, "w3", day(2))).toBeNull();
  });

  it("shows again in a counted workout without counting it twice", () => {
    const s = visit(EMPTY_SKIP_HINT, "w1", 0).state;
    const again = visit(s, "w1", 0);
    expect(again.phase).toBe("first");
    expect(again.state).toEqual(s);
  });

  it("stops the first run on ✕", () => {
    const s = stoppedInW1();
    expect(s.stoppedIn).toBe("w1");
    expect(s.stoppedAt).toBe(day(0).toISOString());
    expect(skipHintPhase(s, "w1", day(0))).toBeNull();
    expect(skipHintPhase(s, "w2", day(1))).toBeNull();
  });

  it("stops the first run on a swipe-skip, even before the caption showed", () => {
    const s = markSwipeSkip(EMPTY_SKIP_HINT, "first", "w1", day(0));
    expect(s).toEqual({ ...EMPTY_SKIP_HINT, stoppedAt: day(0).toISOString(), stoppedIn: "w1" });
  });

  it("keeps the reminder after ✕ in the 3rd workout", () => {
    let s = EMPTY_SKIP_HINT;
    ["w1", "w2", "w3"].forEach((id, i) => (s = visit(s, id, i).state));
    expect(markStopped(s, "first", "w3", day(2))).toEqual(s);
    expect(skipHintPhase(s, "w9", day(32))).toBe("reminder");
  });

  it("brings the reminder 30 days after it stopped, in another workout", () => {
    const s = stoppedInW1();
    expect(skipHintPhase(s, "w2", day(29))).toBeNull();
    expect(skipHintPhase(s, "w2", day(30))).toBe("reminder");
    expect(skipHintPhase(s, "w1", day(40))).toBeNull();
  });

  it("keeps the reminder after a swipe in the workout it stopped in", () => {
    let s = markSwipeSkip(EMPTY_SKIP_HINT, "first", "w1", day(0));
    s = markSwipeSkip(s, "first", "w1", day(0));
    expect(s.swipedLater).toBe(false);
    expect(skipHintPhase(s, "w2", day(30))).toBe("reminder");
  });

  it("drops the reminder after a swipe in a later workout", () => {
    const s = markSwipeSkip(stoppedInW1(), null, "w2", day(5));
    expect(s.swipedLater).toBe(true);
    expect(skipHintPhase(s, "w3", day(31))).toBeNull();
  });

  it("shows the reminder in one workout only, and again when it is reopened", () => {
    const v = visit(stoppedInW1(), "w2", 31);
    expect(v.phase).toBe("reminder");
    expect(v.state.reminderIn).toBe("w2");
    expect(skipHintPhase(v.state, "w2", day(31))).toBe("reminder");
    expect(skipHintPhase(v.state, "w3", day(32))).toBeNull();
  });

  it("ends the reminder on ✕ or a swipe-skip", () => {
    const s = visit(stoppedInW1(), "w2", 31).state;
    const closed = markStopped(s, "reminder", "w2", day(31));
    expect(closed.reminderDone).toBe(true);
    expect(skipHintPhase(closed, "w2", day(31))).toBeNull();
    const swiped = markSwipeSkip(s, "reminder", "w2", day(31));
    expect(swiped.reminderDone).toBe(true);
    expect(skipHintPhase(swiped, "w2", day(31))).toBeNull();
  });
});
