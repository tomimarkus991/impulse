import { describe, expect, it } from "@jest/globals";
import {
  ARROW,
  inHost,
  insideBounds,
  MARK_EDGE,
  MARK_GAP,
  placeMark,
  type HintBounds,
} from "../hintPlace";

const phone: HintBounds = { width: 400, height: 800, top: 40, bottom: 20 };
const at = (x: number, y: number, width = 80, height = 30) => ({ x, y, width, height });

describe("insideBounds", () => {
  it("takes a target fully on screen", () => {
    expect(insideBounds(at(10, 100), phone)).toBe(true);
    expect(insideBounds(at(0, 40, 400, 740), phone)).toBe(true);
  });

  it("turns down a target cut by an edge or a bar", () => {
    expect(insideBounds(at(10, 20), phone)).toBe(false);
    expect(insideBounds(at(10, 770), phone)).toBe(false);
    expect(insideBounds(at(-30, 100), phone)).toBe(false);
    expect(insideBounds(at(350, 100), phone)).toBe(false);
  });

  it("turns down a target with no size", () => {
    expect(insideBounds(at(0, 0, 0, 0), phone)).toBe(false);
  });
});

describe("placeMark", () => {
  it("goes under a target with room below, its arrow on the target's middle", () => {
    const p = placeMark(at(160, 100), phone);
    expect(p).toEqual({
      left: 50,
      width: 300,
      below: true,
      top: 100 + 30 + MARK_GAP + ARROW,
      arrowX: 150,
    });
  });

  it("goes above a target near the bottom", () => {
    const p = placeMark(at(160, 700), phone);
    expect(p.below).toBe(false);
    expect(p.bottom).toBe(800 - 700 + MARK_GAP + ARROW);
    expect(p.top).toBeUndefined();
  });

  it("stays inside the screen's sides, the arrow still over the target", () => {
    const p = placeMark(at(0, 100, 40, 30), phone);
    expect(p.left).toBe(MARK_EDGE);
    expect(p.arrowX).toBe(18);
    const q = placeMark(at(360, 100, 40, 30), phone);
    expect(q.left + q.width).toBe(400 - MARK_EDGE);
    // Held off the rounded corner, still over the target (360–400)
    expect(q.arrowX).toBe(q.width - 18);
    expect(q.left + q.arrowX).toBeGreaterThanOrEqual(360);
  });

  it("narrows on a small screen", () => {
    expect(placeMark(at(100, 100), { ...phone, width: 300 }).width).toBe(300 - 2 * MARK_EDGE);
  });

  it("takes the roomier side when neither fits", () => {
    const short: HintBounds = { width: 400, height: 300, top: 0, bottom: 0 };
    expect(placeMark(at(100, 160, 80, 30), short).below).toBe(false);
    expect(placeMark(at(100, 100, 80, 30), short).below).toBe(true);
  });
});

describe("inHost", () => {
  it("is the window place in a host that fills the window", () => {
    const p = placeMark(at(160, 100), phone);
    expect(inHost(p, { x: 0, y: 0, height: 800 }, 800)).toEqual({
      left: p.left,
      width: p.width,
      top: p.top,
      bottom: undefined,
    });
  });

  it("measures from a shorter host's own bottom (a tab screen over the tab bar)", () => {
    const p = placeMark(at(160, 700), phone);
    // The bubble's bottom sits at window y 700 - 12 = 688; the host ends at 716
    expect(inHost(p, { x: 0, y: 0, height: 716 }, 800).bottom).toBe(716 - 688);
  });

  it("moves a below place up by where the host starts", () => {
    const p = placeMark(at(160, 100), phone);
    expect(inHost(p, { x: 0, y: 50, height: 750 }, 800).top).toBe(p.top! - 50);
  });
});
