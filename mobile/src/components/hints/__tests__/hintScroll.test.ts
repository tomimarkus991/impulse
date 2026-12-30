import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { createHintScroll, HINT_SETTLE_MS } from "../hintScroll";

const hint = () => ({ dismiss: jest.fn(), measure: jest.fn() });

describe("createHintScroll", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it("hides every hint when the list moves", () => {
    const a = hint();
    const b = hint();
    createHintScroll([a, b]).moving();
    expect(a.dismiss).toHaveBeenCalledTimes(1);
    expect(b.dismiss).toHaveBeenCalledTimes(1);
    expect(a.measure).not.toHaveBeenCalled();
  });

  it("measures again a moment after a drag ends", () => {
    const a = hint();
    const scroll = createHintScroll([a]);
    scroll.moving();
    scroll.endDrag();
    jest.advanceTimersByTime(HINT_SETTLE_MS - 1);
    expect(a.measure).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(a.measure).toHaveBeenCalledTimes(1);
  });

  it("waits for a fling to stop", () => {
    const a = hint();
    const scroll = createHintScroll([a]);
    scroll.endDrag();
    scroll.moving();
    jest.advanceTimersByTime(HINT_SETTLE_MS);
    expect(a.measure).not.toHaveBeenCalled();
    scroll.settled();
    expect(a.measure).toHaveBeenCalledTimes(1);
  });

  it("measures nothing after it stops", () => {
    const a = hint();
    const scroll = createHintScroll([a]);
    scroll.endDrag();
    scroll.stop();
    jest.advanceTimersByTime(HINT_SETTLE_MS);
    expect(a.measure).not.toHaveBeenCalled();
  });
});
