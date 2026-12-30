import { describe, expect, it } from "@jest/globals";
import { SECTION_HELP, SECTIONS } from "../labels";

describe("SECTION_HELP", () => {
  it("has a line for every section", () => {
    for (const section of SECTIONS) expect(SECTION_HELP[section]).toMatch(/\S/);
  });
});
