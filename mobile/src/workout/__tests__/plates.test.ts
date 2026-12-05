import { describe, expect, it } from "@jest/globals";
import { BAR_KG, kgFromSlider, KG_MAX, platesFor, sliderFromKg, stepKg } from "../plates";

describe("platesFor", () => {
  it("hangs every added kg on the belt, biggest plates first", () => {
    expect(platesFor(37.5, "bodyweight")).toEqual([20, 15, 2.5]);
  });

  it("puts half of what's above the bar on each side of a barbell", () => {
    expect(BAR_KG).toBe(20);
    // 100 kg: 40 kg a side
    expect(platesFor(100, "external")).toEqual([20, 20]);
    expect(platesFor(62.5, "external")).toEqual([20, 1.25]);
  });

  it("shows no plates for an empty bar, a light barbell or no kg", () => {
    expect(platesFor(20, "external")).toEqual([]);
    expect(platesFor(15, "external")).toEqual([]);
    expect(platesFor(null, "bodyweight")).toEqual([]);
    expect(platesFor(0, "bodyweight")).toEqual([]);
  });

  it("leaves out what no plate makes", () => {
    expect(platesFor(1, "bodyweight")).toEqual([]);
    expect(platesFor(6, "bodyweight")).toEqual([5]);
  });
});

describe("stepKg", () => {
  it("steps by 2.5 kg", () => {
    expect(stepKg(10, 1, "bodyweight")).toBe(12.5);
    expect(stepKg(10, -1, "bodyweight")).toBe(7.5);
  });

  it("starts from nothing and goes back to nothing", () => {
    expect(stepKg(null, 1, "bodyweight")).toBe(2.5);
    expect(stepKg(2.5, -1, "bodyweight")).toBeNull();
    expect(stepKg(null, -1, "bodyweight")).toBeNull();
  });

  it("snaps an odd typed kg onto the 2.5 grid", () => {
    expect(stepKg(11, 1, "bodyweight")).toBe(12.5);
    expect(stepKg(11, -1, "bodyweight")).toBe(10);
  });

  it("steps by the picked step, snapping onto its grid", () => {
    expect(stepKg(10, 1, "bodyweight", 1)).toBe(11);
    expect(stepKg(10.5, 1, "bodyweight", 2)).toBe(12);
    expect(stepKg(10.5, -1, "bodyweight", 2)).toBe(10);
    expect(stepKg(0.5, -1, "bodyweight", 0.5)).toBeNull();
    expect(stepKg(59.5, 1, "bodyweight", 2)).toBe(60);
  });

  it("stops at the slider's top", () => {
    expect(KG_MAX.bodyweight).toBe(60);
    expect(KG_MAX.external).toBe(200);
    expect(stepKg(60, 1, "bodyweight")).toBe(60);
    expect(stepKg(200, 1, "external")).toBe(200);
  });
});

describe("slider", () => {
  // Bodyweight: 0-10 kg in 1 kg notches (10), then 2 kg notches to 60 (25) = 35 notches
  it("moves 1 kg at a time up to 10 kg", () => {
    expect(kgFromSlider(5 / 35, "bodyweight")).toBe(5);
    expect(kgFromSlider(10 / 35, "bodyweight")).toBe(10);
    expect(kgFromSlider(0, "bodyweight")).toBeNull();
  });

  it("moves 2 kg at a time above 10 kg", () => {
    expect(kgFromSlider(11 / 35, "bodyweight")).toBe(12);
    expect(kgFromSlider(1, "bodyweight")).toBe(60);
    expect(kgFromSlider(11 / 105, "external")).toBe(12);
    expect(kgFromSlider(1.2, "external")).toBe(200);
  });

  it("maps kg back to a position", () => {
    expect(sliderFromKg(10, "bodyweight")).toBeCloseTo(10 / 35);
    expect(sliderFromKg(12, "bodyweight")).toBeCloseTo(11 / 35);
    expect(sliderFromKg(60, "bodyweight")).toBe(1);
    expect(sliderFromKg(null, "external")).toBe(0);
    expect(sliderFromKg(500, "external")).toBe(1);
  });
});
