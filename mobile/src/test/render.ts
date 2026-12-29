import { act, type ReactElement } from "react";
import { createRoot, type Root, type TestNode } from "test-renderer";

/** Renders a component the way a test can read it: host views and text, no native code */
export const render = async (element: ReactElement) => {
  const root = createRoot();
  await act(async () => root.render(element));
  return root;
};

/** All the text under a node, nested Text joined */
export const textOf = (node: TestNode): string =>
  typeof node === "string" ? node : node.children.map(textOf).join("");

/** Taps the control with this accessibility label: a Pressable's host view answers onClick */
export const press = async (root: Root, label: string) => {
  const [control] = root.container.queryAll(n => n.props.accessibilityLabel === label);
  if (!control) throw new Error(`No control labelled "${label}"`);
  await act(async () => control.props.onClick({}));
};
