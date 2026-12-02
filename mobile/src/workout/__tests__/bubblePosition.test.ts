import { describe, expect, it } from "@jest/globals";
import { bubblePoint, parseBubble, snapBubble } from "../bubblePosition";

const b = { width: 400, height: 800, size: 64, margin: 12, top: 40, bottom: 30 };

describe("snapBubble", () => {
  it("snaps to the nearer side edge by the bubble's centre", () => {
    expect(snapBubble(100, 300, b)).toEqual({ side: "left", y: 300 });
    expect(snapBubble(170, 300, b).side).toBe("right");
  });
  it("keeps the bubble inside the safe area", () => {
    expect(snapBubble(0, -50, b).y).toBe(52);
    expect(snapBubble(0, 900, b).y).toBe(800 - 30 - 12 - 64);
  });
});

describe("bubblePoint", () => {
  it("places it at the edge margin", () => {
    expect(bubblePoint({ side: "left", y: 300 }, b)).toEqual({ x: 12, y: 300 });
    expect(bubblePoint({ side: "right", y: 300 }, b)).toEqual({ x: 400 - 12 - 64, y: 300 });
  });
});

describe("parseBubble", () => {
  it("restores a stored position, clamped to this screen", () => {
    expect(parseBubble('{"side":"left","y":2000}', b)).toEqual({ side: "left", y: 694 });
  });
  it("defaults to the right edge for missing or broken data", () => {
    expect(parseBubble(null, b)).toEqual({ side: "right", y: 528 });
    expect(parseBubble("{oops", b).side).toBe("right");
    expect(parseBubble('{"side":"up","y":1}', b).side).toBe("right");
  });
});
