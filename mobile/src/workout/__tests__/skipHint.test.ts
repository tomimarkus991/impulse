import { describe, expect, it } from "@jest/globals";
import {
  EMPTY_SKIP_HINT,
  hintRow,
  markShown,
  markStopped,
  markSwipeSkip,
  skipHintPhase,
  type HintCard,
  type HintMember,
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

const member = (over: Partial<HintMember> = {}): HintMember => ({
  id: "a",
  status: "planned",
  kind: "reps",
  timed: false,
  sets: [],
  rows: 3,
  locked: false,
  ...over,
});
const logged = { skipped: false };
const card = (members: HintMember[], hidden = false): HintCard => ({ members, hidden });
/** A card done before the others, so the workout has a logged set */
const done = card([member({ id: "done", sets: [logged], rows: 1 })]);

describe("hintRow", () => {
  it("waits for a logged set: a logged warm-up counts, a skipped set doesn't", () => {
    expect(hintRow([card([member()])])).toBeNull();
    expect(hintRow([card([member({ sets: [{ skipped: true }] })])])).toBeNull();
    // Any logged set, warm-ups included (a warm-up is a set with warmup: true)
    const warmedUp = card([member({ sets: [logged], rows: 4 })]);
    expect(hintRow([warmedUp])).toEqual({ weId: "a", rowIndex: 1 });
  });

  it("picks the next open row of the first card on screen", () => {
    const cards = [done, card([member({ id: "b" })]), card([member({ id: "c" })])];
    expect(hintRow(cards)).toEqual({ weId: "b", rowIndex: 0 });
  });

  it("passes over a collapsed or folded card", () => {
    const cards = [done, card([member({ id: "b" })], true), card([member({ id: "c" })])];
    expect(hintRow(cards)).toEqual({ weId: "c", rowIndex: 0 });
  });

  it("passes over a locked exercise", () => {
    const cards = [done, card([member({ id: "b", locked: true })]), card([member({ id: "c" })])];
    expect(hintRow(cards)).toEqual({ weId: "c", rowIndex: 0 });
  });

  it("goes lane by lane in a superset, past a skipped member", () => {
    const superset = card([
      member({ id: "a1", status: "skipped" }),
      member({ id: "a2", sets: [logged] }),
    ]);
    expect(hintRow([superset])).toEqual({ weId: "a2", rowIndex: 1 });
  });

  it("passes over a lone duration or distance exercise, which shows a clock", () => {
    const run = card([member({ id: "run", kind: "distance", rows: 1 })]);
    expect(hintRow([done, run, card([member({ id: "c" })])])).toEqual({ weId: "c", rowIndex: 0 });
    // A timed hold has rows, and so has a duration exercise in a superset
    const hold = card([member({ id: "hold", kind: "duration", timed: true })]);
    expect(hintRow([done, hold])).toEqual({ weId: "hold", rowIndex: 0 });
    const lane = card([member({ id: "plank", kind: "duration" }), member({ id: "b" })]);
    expect(hintRow([done, lane])).toEqual({ weId: "plank", rowIndex: 0 });
  });

  it("has no row on a fully logged card held open", () => {
    expect(hintRow([card([member({ sets: [logged, logged], rows: 2 })])])).toBeNull();
  });
});
