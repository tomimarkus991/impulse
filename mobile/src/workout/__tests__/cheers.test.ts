import { describe, expect, it } from "@jest/globals";
import { CHEERS, cheerAt } from "../cheers";

describe("cheerAt", () => {
  it("never repeats the previous cheer", () => {
    for (let n = 0; n < CHEERS.length * 2; n++) expect(cheerAt(n + 1)).not.toBe(cheerAt(n));
  });

  it("goes round all of them", () => {
    expect(new Set(CHEERS.map((_, n) => cheerAt(n))).size).toBe(CHEERS.length);
  });
});
