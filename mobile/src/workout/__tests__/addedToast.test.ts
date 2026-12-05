import { describe, expect, it } from "@jest/globals";
import { addedToast } from "../addedToast";

describe("addedToast", () => {
  it("names one or two exercises", () => {
    expect(addedToast(["Face pull"], 3)).toEqual({ names: "Face pull added", count: null });
    expect(addedToast(["Face pull", "Hammer curl"], 3)).toEqual({
      names: "Face pull and Hammer curl added",
      count: null,
    });
  });

  it("counts three or more, with the sets each got", () => {
    expect(addedToast(["A", "B", "C"], 3)).toEqual({
      names: null,
      count: { title: "3 exercises added", detail: "3 sets each" },
    });
    expect(addedToast(["A", "B", "C", "D"], 1)!.count!.detail).toBe("1 set each");
  });

  it("is null when nothing was added", () => {
    expect(addedToast([], 3)).toBeNull();
  });
});
