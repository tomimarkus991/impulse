import { describe, expect, it } from "@jest/globals";
import { MAX_TARGET } from "../formatTarget";
import { stepTargets } from "../targetStep";

const t = (sets: number, min: number | null, max: number | null) => ({ sets, min, max });

describe("stepTargets", () => {
  it("keeps at least one set", () => {
    expect(stepTargets(t(1, null, null), "sets", -1)).toEqual(t(1, null, null));
    expect(stepTargets(t(3, null, null), "sets", 1)).toEqual(t(4, null, null));
  });

  it("goes from 1 to empty and back", () => {
    expect(stepTargets(t(3, 1, null), "min", -1)).toEqual(t(3, null, null));
    expect(stepTargets(t(3, null, 1), "max", -1)).toEqual(t(3, null, null));
    expect(stepTargets(t(3, null, null), "min", -1)).toEqual(t(3, null, null));
  });

  it("starts an empty bound at the other one, or 1", () => {
    expect(stepTargets(t(3, null, 12), "min", 1)).toEqual(t(3, 12, 12));
    expect(stepTargets(t(3, 8, null), "max", 1)).toEqual(t(3, 8, 8));
    expect(stepTargets(t(3, null, null), "min", 1)).toEqual(t(3, 1, null));
    expect(stepTargets(t(3, null, MAX_TARGET), "min", 1)).toEqual(t(3, 1, MAX_TARGET));
  });

  it("nudges the other bound so min never passes max", () => {
    expect(stepTargets(t(3, 12, 12), "min", 1)).toEqual(t(3, 13, 13));
    expect(stepTargets(t(3, 8, 8), "max", -1)).toEqual(t(3, 7, 7));
    expect(stepTargets(t(3, 8, 12), "max", -1)).toEqual(t(3, 8, 11));
  });

  it("steps by the given step, e.g. 5 seconds", () => {
    expect(stepTargets(t(3, 30, 45), "max", 1, 5)).toEqual(t(3, 30, 50));
    expect(stepTargets(t(3, 5, 45), "min", -1, 5)).toEqual(t(3, null, 45));
    expect(stepTargets(t(3, null, null), "min", 1, 5)).toEqual(t(3, 5, null));
  });

  it("leaves a MAX top alone; the MAX chip turns it off", () => {
    expect(stepTargets(t(3, 5, MAX_TARGET), "max", 1)).toEqual(t(3, 5, MAX_TARGET));
    expect(stepTargets(t(3, 5, MAX_TARGET), "min", 1)).toEqual(t(3, 6, MAX_TARGET));
  });
});
