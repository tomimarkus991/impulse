import { useEffect, useRef } from "react";
import { Keyboard } from "react-native";

/**
 * Calls `onHide` when the keyboard closes while `active`. Closing it with the back gesture leaves
 * the field focused, so neither blur nor end-editing fires; this is the only sign typing is done.
 */
export const useKeyboardHide = (active: boolean, onHide: () => void) => {
  const hide = useRef(onHide);
  hide.current = onHide;
  useEffect(() => {
    if (!active) return;
    const sub = Keyboard.addListener("keyboardDidHide", () => hide.current());
    return () => sub.remove();
  }, [active]);
};
