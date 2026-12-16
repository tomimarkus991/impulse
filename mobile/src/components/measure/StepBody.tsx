import React, { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import { Keyboard, ScrollView, ScrollViewInstance, TextInput, View } from "react-native";

// Room left under a focused field, so its whole box shows above the buttons, not just the cursor
const REVEAL_MARGIN = 16;
// Lets the KeyboardAvoidingView shrink the step before the field is measured
const SETTLE_MS = 80;

const RevealContext = createContext<() => void>(() => {});

/** For a field's onFocus: scrolls the step so the field shows whole when focus moves while typing */
export const useRevealOnFocus = () => useContext(RevealContext);

/** A step's scrolling content above its bottom buttons, which stay put */
export const StepBody = ({ children, buttons }: { children: ReactNode; buttons: ReactNode }) => {
  const scroll = useRef<ScrollViewInstance>(null);
  const scrollY = useRef(0);

  // Android only scrolls the cursor into view, so the field's lower half hid under the buttons
  const reveal = () =>
    setTimeout(() => {
      const input = TextInput.State.currentlyFocusedInput();
      const view = scroll.current;
      if (!input || !view) return;
      view.measureInWindow((_x, viewTop, _w, viewHeight) =>
        input.measureInWindow((_ix, inputTop, _iw, inputHeight) => {
          const over = inputTop + inputHeight + REVEAL_MARGIN - (viewTop + viewHeight);
          if (over > 0) view.scrollTo({ y: scrollY.current + over, animated: true });
        })
      );
    }, SETTLE_MS);

  useEffect(() => {
    const sub = Keyboard.addListener("keyboardDidShow", reveal);
    return () => sub.remove();
  }, []);

  return (
    <RevealContext.Provider value={reveal}>
      <View className="flex-1">
        <ScrollView
          ref={scroll}
          className="flex-1"
          contentContainerClassName="px-5 pt-2 pb-6 gap-4"
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={16}
          onScroll={e => {
            scrollY.current = e.nativeEvent.contentOffset.y;
          }}
        >
          {children}
        </ScrollView>
        <View className="px-5 pt-2 pb-3 gap-3">{buttons}</View>
      </View>
    </RevealContext.Provider>
  );
};
