import { useEffect, useState, useSyncExternalStore } from "react";
import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { HintId } from "../../workout/hints";
import { createHint } from "./hintController";

/**
 * A coach mark for one control (roadmap 9 ②). Put `targetRef` on the control's View
 * (`collapsable={false}`) and render `<CoachMark>` with `anchor` while `show` is true. It measures
 * when it becomes ready and when its target appears; call `measure()` again after the target
 * moves (once a scroll settles), or `relayout()` when content above it changes size. The control's own onPress calls `close()`; a scroll
 * calls `dismiss()`. `edges` are the distances from the window's top and bottom that something
 * covers (a slim bar, a tab bar); the safe area by default. Destructure `targetRef` before
 * passing it on (`const { targetRef } = hint; <View ref={targetRef} />`): the React Compiler's
 * lint reads `ref={hint.targetRef}` as reading a ref during render.
 */
export const useHint = (id: HintId, ready: boolean, edges?: { top?: number; bottom?: number }) => {
  const [hint] = useState(() => createHint(id));
  const { show, anchor } = useSyncExternalStore(hint.subscribe, hint.view);
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const top = edges?.top ?? insets.top;
  const bottom = edges?.bottom ?? insets.bottom;
  useEffect(() => hint.connect(), [hint]);
  useEffect(() => {
    hint.update({ ready, bounds: { width: window.width, height: window.height, top, bottom } });
  }, [hint, ready, window.width, window.height, top, bottom]);
  return {
    show,
    anchor,
    targetRef: hint.setTarget,
    measure: hint.measure,
    relayout: hint.relayout,
    close: hint.close,
    dismiss: hint.dismiss,
  };
};
