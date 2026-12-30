import { describe, expect, it, jest } from "@jest/globals";
import type { ReactElement, ReactNode } from "react";
import { SKIP_HINT_TEXT, SkipHintCaption } from "../SkipHintCaption";

// No component renderer in this repo: the caption has no hooks, so call it and walk its elements
type Props = {
  children?: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: { color?: string };
};
const elements = (node: ReactNode): ReactElement<Props>[] => {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== "object" || !("props" in node)) return [];
  const el = node as ReactElement<Props>;
  return [el, ...elements(el.props.children)];
};
const own = (e: ReactElement<Props>) =>
  [e.props.children].flat().filter((c): c is string => typeof c === "string");
const texts = (node: ReactNode) => elements(node).flatMap(own);
/** The colour of the element whose own text is `text` */
const colorOf = (node: ReactNode, text: string) =>
  elements(node).find(e => own(e).includes(text))?.props.style?.color;

describe("SkipHintCaption", () => {
  it("says how to skip, and ✕ closes it", () => {
    const onClose = jest.fn();
    const tree = SkipHintCaption({ onClose });
    expect(texts(tree)).toEqual([SKIP_HINT_TEXT, "← ", "✕"]);
    elements(tree).find(e => e.props.accessibilityLabel === "Hide the swipe tip")!.props.onPress!();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("uses the coach marks' colours: blue arrow and ✕, light grey text, no yellow", () => {
    const tree = SkipHintCaption({ onClose: () => {} });
    expect(colorOf(tree, "← ")).toBe("#0A84FF");
    expect(colorOf(tree, "✕")).toBe("#0A84FF");
    expect(colorOf(tree, SKIP_HINT_TEXT)).toBe("#c7c7cc");
    expect(JSON.stringify(elements(tree).map(e => e.props.style))).not.toMatch(/FFD60A/i);
  });
});
