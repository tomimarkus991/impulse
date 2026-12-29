import { describe, expect, it, jest } from "@jest/globals";
import type { ReactElement, ReactNode } from "react";
import { CoachMarkBubble, tileColor } from "../CoachMarkBubble";

// No component renderer in this repo: the bubble has no hooks, so call it and walk its elements
type Props = {
  children?: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  title?: unknown;
};
const elements = (node: ReactNode): ReactElement<Props>[] => {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== "object" || !("props" in node)) return [];
  const el = node as ReactElement<Props>;
  return [el, ...elements(el.props.children)];
};
// A string child, or a RealButton's `title`
const texts = (node: ReactNode) =>
  elements(node).flatMap(e => [
    ...[e.props.children].flat().filter(c => typeof c === "string"),
    ...(typeof e.props.title === "string" ? [e.props.title] : []),
  ]);
const pressable = (node: ReactNode, text: string) =>
  elements(node).find(e => typeof e.props.onPress === "function" && texts(e).includes(text))!;
const labelled = (node: ReactNode, label: string) =>
  elements(node).find(e => e.props.accessibilityLabel === label);

const bubble = (
  action?: { label: string; onPress: () => void },
  step?: { at: number; of: number }
) => {
  const onClose = jest.fn();
  const tree = CoachMarkBubble({
    title: "Rest",
    body: "It starts after a set.",
    icon: "timer",
    action,
    step,
    onClose,
    below: true,
    arrowX: 40,
  });
  return { tree, onClose };
};

describe("CoachMarkBubble", () => {
  it("shows the title, the body and the action", () => {
    expect(texts(bubble({ label: "Got it", onPress: jest.fn() }).tree)).toEqual([
      "Rest",
      "It starts after a set.",
      "Got it",
    ]);
    expect(texts(bubble().tree)).toEqual(["Rest", "It starts after a set."]);
  });

  it("calls onClose from close and the action's handler from the action", () => {
    const onPress = jest.fn();
    const { tree, onClose } = bubble({ label: "Next", onPress });
    labelled(tree, "Close tip")!.props.onPress!();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
    pressable(tree, "Next").props.onPress!();
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("labels close for a screen reader", () => {
    expect(typeof labelled(bubble().tree, "Close tip")?.props.onPress).toBe("function");
  });

  it("shows step dots only in a tour", () => {
    const action = { label: "Next", onPress: jest.fn() };
    expect(labelled(bubble(action, { at: 1, of: 3 }).tree, "Tip 1 of 3")).toBeDefined();
    expect(labelled(bubble(action).tree, "Tip 1 of 3")).toBeUndefined();
  });
});

describe("tileColor", () => {
  it("is the icon's own colour, soft", () => {
    expect(tileColor("bolt")).toBe("#FF9F0A2e");
    expect(tileColor("calendar")).toBe("#FF453A2e");
  });

  it("is a faint grey for a one-colour control", () => {
    expect(tileColor("chart")).toBe("rgba(255,255,255,0.08)");
  });
});
