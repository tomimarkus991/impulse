import { beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../../test/kvStoreMock"));

import { isHintSeen, markHintSeen, resetHints } from "../../../settings/hintsSeen";
import { PROGRESS_TOUR, type HintId } from "../../../workout/hints";
import type { HintTarget } from "../hintController";
import type { HintBounds } from "../hintPlace";
import { claimHintSlot, hintSlotHolder, releaseHintSlot } from "../hintSlot";
import { createTour, TOUR_SETTLE_MS } from "../tour";

const bounds: HintBounds = { width: 400, height: 800, top: 100, bottom: 80 };

/**
 * A scroll list of targets at content positions; `scrollY` moves them all. A target's window y is
 * its content y less the scroll, plus where the list starts (100)
 */
const list = (tops: Partial<Record<HintId, number>>, height = 60) => {
  let scrollY = 0;
  const waits: (() => void)[] = [];
  const node = (top: number): HintTarget => ({
    measureInWindow: done => done(16, 100 + top - scrollY, 368, height),
  });
  const tour = createTour(PROGRESS_TOUR, {
    target: id => (tops[id] == null ? null : node(tops[id])),
    wait: (ms, then) => {
      expect(ms).toBe(TOUR_SETTLE_MS);
      waits.push(then);
      return () => waits.splice(waits.indexOf(then), 1);
    },
  });
  tour.update({ bounds, scrollBy: dy => (scrollY = Math.max(0, scrollY + dy)) });
  /** Lets the scroll settle */
  const settle = () => waits.splice(0).forEach(w => w());
  return { tour, settle, scrolled: () => scrollY };
};

describe("createTour", () => {
  beforeEach(() => {
    resetHints();
    if (hintSlotHolder()) releaseHintSlot(hintSlotHolder()!);
  });

  it("steps in order, marking each seen on Next", () => {
    const { tour } = list({ balance: 50, next: 200, achievements: 350 });
    tour.start();
    expect(tour.view().step).toBe("balance");
    expect(hintSlotHolder()).toBe("balance");
    tour.next();
    expect(isHintSeen("balance")).toBe(true);
    expect(tour.view().step).toBe("next");
    tour.next();
    expect(tour.view()).toEqual({
      step: "achievements",
      anchor: { x: 16, y: 450, width: 368, height: 60 },
    });
    tour.next();
    expect(tour.view().step).toBeNull();
    expect(PROGRESS_TOUR.every(isHintSeen)).toBe(true);
    expect(hintSlotHolder()).toBeNull();
  });

  it("scrolls a step into view, waits for it to settle, then shows it", () => {
    const { tour, settle, scrolled } = list({ balance: 900, next: 1000, achievements: 1100 });
    tour.start();
    expect(tour.view().step).toBeNull();
    // Its top a third of the way down the 620 px that show
    expect(scrolled()).toBe(900 + 100 - (100 + 620 / 3));
    settle();
    expect(tour.view().step).toBe("balance");
  });

  it("skips a missing target without marking it seen", () => {
    const { tour } = list({ balance: 50, achievements: 350 });
    tour.start();
    tour.next();
    expect(tour.view().step).toBe("achievements");
    expect(isHintSeen("next")).toBe(false);
  });

  it("skips a target rendered as nothing", () => {
    const { tour } = list({ balance: 50, next: 200 }, 0);
    tour.start();
    expect(tour.view().step).toBeNull();
    expect(PROGRESS_TOUR.some(isHintSeen)).toBe(false);
  });

  it("skips a target that can't be brought fully into view", () => {
    const { tour, settle } = list({ balance: 50, next: 200 }, 700);
    tour.start();
    // Balance, then next: each scrolled once, then passed over
    settle();
    settle();
    expect(tour.view().step).toBeNull();
    expect(isHintSeen("balance")).toBe(false);
  });

  it("shows an outside step above the list without scrolling to it", () => {
    const tab: HintTarget = { measureInWindow: done => done(270, 60, 120, 40) };
    const withTab = createTour(PROGRESS_TOUR, {
      target: id => (id === "achievements" ? tab : null),
      wait: () => () => {},
    });
    withTab.update({
      bounds,
      scrollBy: () => {
        throw new Error("scrolled");
      },
      outside: { ids: ["achievements"], bounds: { ...bounds, top: 24 } },
    });
    withTab.start();
    expect(withTab.view()).toEqual({
      step: "achievements",
      anchor: { x: 270, y: 60, width: 120, height: 40 },
    });
  });

  it("skips an outside step that doesn't fit its bounds, without scrolling", () => {
    const tab: HintTarget = { measureInWindow: done => done(270, 10, 120, 40) };
    const scrollBy = jest.fn();
    const tour = createTour(PROGRESS_TOUR, {
      target: id => (id === "achievements" ? tab : null),
      wait: () => () => {},
    });
    tour.update({
      bounds,
      scrollBy,
      outside: { ids: ["achievements"], bounds: { ...bounds, top: 24 } },
    });
    tour.start();
    expect(tour.view().step).toBeNull();
    expect(scrollBy).not.toHaveBeenCalled();
    expect(isHintSeen("achievements")).toBe(false);
  });

  it("marks all three seen on ✕", () => {
    const { tour } = list({ balance: 50, next: 200, achievements: 350 });
    tour.start();
    tour.close();
    expect(tour.view().step).toBeNull();
    expect(PROGRESS_TOUR.every(isHintSeen)).toBe(true);
    expect(hintSlotHolder()).toBeNull();
  });

  it("ends without marking anything on a scroll by hand", () => {
    const { tour, settle } = list({ balance: 50, next: 900 });
    tour.start();
    tour.next();
    tour.stop();
    settle();
    expect(tour.view().step).toBeNull();
    expect(isHintSeen("balance")).toBe(true);
    expect(isHintSeen("next")).toBe(false);
  });

  it("starts again at the first step not seen", () => {
    markHintSeen("balance");
    const { tour } = list({ balance: 50, next: 200, achievements: 350 });
    tour.start();
    expect(tour.view().step).toBe("next");
  });

  it("waits while another hint holds the slot", () => {
    claimHintSlot("rest");
    const { tour } = list({ balance: 50 });
    tour.start();
    expect(tour.view().step).toBeNull();
    releaseHintSlot("rest");
    expect(tour.view().step).toBe("balance");
  });
});
