import { beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../../test/kvStoreMock"));

import { isHintSeen, markHintSeen, resetHints } from "../../../settings/hintsSeen";
import type { HintId } from "../../../workout/hints";
import { createHint, type HintTarget } from "../hintController";
import type { HintBounds } from "../hintPlace";
import { hintSlotHolder } from "../hintSlot";

const bounds: HintBounds = { width: 400, height: 800, top: 40, bottom: 20 };

/** A View stand-in that answers measureInWindow at once with where it is */
const node = (x: number, y: number, width = 80, height = 30): HintTarget => ({
  measureInWindow: done => done(x, y, width, height),
});

/** A hint whose screen is up, with its target on screen */
const mounted = (id: HintId, target = node(20, 200), ready = true) => {
  const hint = createHint(id);
  const disconnect = hint.connect();
  hint.setTarget(target);
  hint.update({ ready, bounds });
  return { hint, disconnect };
};

const open: { disconnect: () => void }[] = [];
const mount = (...args: Parameters<typeof mounted>) => {
  const m = mounted(...args);
  open.push(m);
  return m.hint;
};

describe("createHint", () => {
  beforeEach(() => {
    open.splice(0).forEach(m => m.disconnect());
    resetHints();
  });

  it("shows when ready, unseen and inside the window", () => {
    const hint = mount("rest");
    expect(hint.view()).toEqual({ show: true, anchor: { x: 20, y: 200, width: 80, height: 30 } });
    expect(hintSlotHolder()).toBe("rest");
  });

  it("doesn't show when not ready, seen, or not fully inside", () => {
    expect(mount("rest", node(20, 200), false).view().show).toBe(false);
    open.splice(0).forEach(m => m.disconnect());
    markHintSeen("steps");
    expect(mount("steps").view().show).toBe(false);
    expect(mount("badge", node(20, 20)).view().show).toBe(false);
    expect(mount("effort", node(20, 790)).view().show).toBe(false);
    expect(hintSlotHolder()).toBeNull();
  });

  it("shows once it becomes ready", () => {
    const hint = mount("rest", node(20, 200), false);
    hint.update({ ready: true, bounds });
    expect(hint.view().show).toBe(true);
  });

  it("measures again when its bounds change, as the screen's layout settles", () => {
    // Measured before the safe area padding moved the screen down
    let y = 200;
    const hint = mount("rest", { measureInWindow: done => done(20, y, 80, 30) });
    y = 345;
    hint.update({ ready: true, bounds: { ...bounds, top: 185 } });
    expect(hint.view().anchor).toEqual({ x: 20, y: 345, width: 80, height: 30 });
  });

  it("stays hidden after a scroll when only its bounds change", () => {
    const hint = mount("rest");
    hint.dismiss();
    hint.update({ ready: true, bounds: { ...bounds, top: 60 } });
    expect(hint.view().show).toBe(false);
  });

  it("follows its target when the content above it changes size", () => {
    // The rest strip ends and the hero shrinks: the rows below move up
    let y = 600;
    const hint = mount("reserve", { measureInWindow: done => done(20, y, 80, 30) });
    y = 400;
    hint.relayout();
    expect(hint.view().anchor).toEqual({ x: 20, y: 400, width: 80, height: 30 });
  });

  it("stays hidden on a relayout after a scroll, and when not showing", () => {
    const hint = mount("reserve");
    hint.dismiss();
    hint.relayout();
    expect(hint.view().show).toBe(false);
    const later = mount("rest", node(20, 200), false);
    later.relayout();
    expect(later.view().show).toBe(false);
  });

  it("makes a second hint wait, then shows it when the slot frees", () => {
    const first = mount("reserve");
    const second = mount("rest", node(20, 400));
    expect(first.view().show).toBe(true);
    expect(second.view().show).toBe(false);
    first.close();
    expect(second.view()).toEqual({
      show: true,
      anchor: { x: 20, y: 400, width: 80, height: 30 },
    });
    expect(hintSlotHolder()).toBe("rest");
  });

  it("marks the hint seen on close", () => {
    const hint = mount("rest");
    hint.close();
    expect(isHintSeen("rest")).toBe(true);
    expect(hint.view().show).toBe(false);
    expect(hintSlotHolder()).toBeNull();
    // Seen for good: measuring again shows nothing
    hint.measure();
    expect(hint.view().show).toBe(false);
  });

  it("hides on dismiss without marking it seen, until measured again", () => {
    const hint = mount("rest");
    hint.dismiss();
    expect(hint.view().show).toBe(false);
    expect(isHintSeen("rest")).toBe(false);
    expect(hintSlotHolder()).toBeNull();
    // A target swapped in while dismissed (the hero scrolled away) waits for the measure
    hint.setTarget(node(20, 60));
    expect(hint.view().show).toBe(false);
    hint.measure();
    expect(hint.view().show).toBe(true);
  });

  it("hides on unmount without marking it seen", () => {
    const { hint, disconnect } = mounted("rest");
    expect(hint.view().show).toBe(true);
    disconnect();
    expect(hint.view().show).toBe(false);
    expect(isHintSeen("rest")).toBe(false);
    expect(hintSlotHolder()).toBeNull();
  });

  it("hides when its target goes, and shows on the next one", () => {
    const hint = mount("rest");
    hint.setTarget(null);
    expect(hint.view().show).toBe(false);
    expect(hintSlotHolder()).toBeNull();
    hint.setTarget(node(20, 60));
    expect(hint.view().anchor?.y).toBe(60);
  });

  it("hides when marked seen on another screen", () => {
    const hint = mount("rest");
    markHintSeen("rest");
    expect(hint.view().show).toBe(false);
    expect(hintSlotHolder()).toBeNull();
  });

  it("ignores a measure that comes back after it was dismissed", () => {
    let answer: (() => void) | null = null;
    const slow: HintTarget = {
      measureInWindow: done => {
        answer = () => done(20, 200, 80, 30);
      },
    };
    const hint = mount("rest", slow);
    hint.dismiss();
    answer!();
    expect(hint.view().show).toBe(false);
    expect(hintSlotHolder()).toBeNull();
  });

  it("tells subscribers when it shows and hides", () => {
    const hint = mount("rest", node(20, 200), false);
    const heard = jest.fn();
    hint.subscribe(heard);
    hint.update({ ready: true, bounds });
    hint.dismiss();
    expect(heard).toHaveBeenCalledTimes(2);
  });
});
