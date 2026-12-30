import { describe, expect, it, jest } from "@jest/globals";
import React from "react";
import { press, render, textOf } from "../../../test/render";
import { GUIDE_CARD, SectionGuide, SlimAddRow } from "../SectionGuide";

describe("SectionGuide", () => {
  it("shows the three section headers and their cards", async () => {
    const root = await render(<SectionGuide onAdd={() => {}} />);
    const text = textOf(root.container);
    for (const label of ["Warm-up", "Main", "Accessory"]) expect(text).toContain(label);
    for (const card of Object.values(GUIDE_CARD)) {
      expect(text).toContain(card.title);
      expect(text).toContain(card.body);
      // The button's plus is its icon, so the text is the label alone
      expect(text).toContain(card.add);
    }
  });

  it("calls back with each card's section", async () => {
    const onAdd = jest.fn();
    const root = await render(<SectionGuide onAdd={onAdd} />);
    await press(root, "Add warm-up");
    await press(root, "Add exercise");
    await press(root, "Add accessory");
    expect(onAdd.mock.calls).toEqual([["warmup"], ["main"], ["accessory"]]);
  });
});

describe("SlimAddRow", () => {
  it("reads as the section's add and what it's for, and calls back on tap", async () => {
    const onPress = jest.fn();
    const root = await render(<SlimAddRow section="accessory" onPress={onPress} />);
    expect(textOf(root.container)).toBe("＋ Add accessory · extras at the end");
    await press(root, "Add accessory, extras at the end");
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("names Main by what it's for", async () => {
    const root = await render(<SlimAddRow section="main" onPress={() => {}} />);
    expect(textOf(root.container)).toBe("＋ Add exercise · the moves you're getting better at");
  });
});
