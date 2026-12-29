import { describe, expect, it } from "@jest/globals";
import React, { act } from "react";
import { render, textOf } from "../../../test/render";
import { SECTION_HELP } from "../../../workout/labels";
import { SectionHelpLine } from "../SectionHelpLine";

describe("SectionHelpLine", () => {
  it("says what the picked section means", async () => {
    const root = await render(<SectionHelpLine section="main" />);
    expect(textOf(root.container)).toBe(SECTION_HELP.main);
  });

  it("follows the tabs to a new section", async () => {
    const root = await render(<SectionHelpLine section="main" />);
    await act(async () => root.render(<SectionHelpLine section="warmup" />));
    expect(textOf(root.container)).toBe(SECTION_HELP.warmup);
    await act(async () => root.render(<SectionHelpLine section="accessory" />));
    expect(textOf(root.container)).toBe(SECTION_HELP.accessory);
  });
});
