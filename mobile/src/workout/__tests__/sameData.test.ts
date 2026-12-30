import { describe, expect, it } from "@jest/globals";
import { sameData } from "../sameData";

describe("sameData", () => {
  it("compares plain data by its contents", () => {
    expect(sameData({ a: [1, { b: "x" }], c: null }, { a: [1, { b: "x" }], c: null })).toBe(true);
    expect(sameData({ a: [1, { b: "x" }] }, { a: [1, { b: "y" }] })).toBe(false);
    expect(sameData([1, 2], [1, 2, 3])).toBe(false);
    expect(sameData({ a: 1 }, { a: 1, b: undefined })).toBe(false);
    expect(sameData({ a: undefined }, { b: undefined })).toBe(false);
    expect(sameData(NaN, NaN)).toBe(true);
    expect(sameData([], {})).toBe(false);
    expect(sameData(null, undefined)).toBe(false);
  });

  it("compares Maps, Sets and Dates by their contents", () => {
    expect(sameData(new Map([["a", [1]]]), new Map([["a", [1]]]))).toBe(true);
    expect(sameData(new Map([["a", [1]]]), new Map([["a", [2]]]))).toBe(false);
    expect(sameData(new Map([["a", 1]]), new Map([["b", 1]]))).toBe(false);
    expect(sameData(new Set(["a", "b"]), new Set(["b", "a"]))).toBe(true);
    expect(sameData(new Set(["a"]), new Set(["b"]))).toBe(false);
    expect(sameData(new Date(5), new Date(5))).toBe(true);
    expect(sameData(new Date(5), new Date(6))).toBe(false);
  });

  it("takes a function, a ref or a class instance as the same only when it is the same one", () => {
    const f = () => 1;
    expect(sameData({ onPress: f }, { onPress: f })).toBe(true);
    expect(sameData({ onPress: f }, { onPress: () => 1 })).toBe(false);
    class Box {
      constructor(public v: number) {}
    }
    const box = new Box(1);
    expect(sameData(box, box)).toBe(true);
    expect(sameData(new Box(1), new Box(1))).toBe(false);
  });
});
