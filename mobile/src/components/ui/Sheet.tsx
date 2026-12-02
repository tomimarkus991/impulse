import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollViewProps,
  View,
} from "react-native";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
  GestureType,
} from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  SharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Drag further than this, or flick down faster, and the sheet closes
const CLOSE_DISTANCE = 120;
const CLOSE_VELOCITY = 800;
// A plain JS function for runOnJS: passing Keyboard.dismiss would capture the Keyboard object
// in the worklet, and Reanimated cannot copy it to the UI thread
const dismissKeyboard = () => Keyboard.dismiss();

/**
 * What an inner scroll list needs to cooperate with the sheet's drag: the drag gesture to run
 * alongside, and a shared value to report its scroll offset into.
 */
type SheetScroll = { drag: GestureType; innerY: SharedValue<number> };
const SheetScrollContext = createContext<SheetScroll | null>(null);

/**
 * A vertical ScrollView for lists inside a Sheet (e.g. ExercisePicker). Inside a sheet it scrolls
 * together with the sheet's drag and reports its offset, so a downward drag scrolls the list back
 * to the top first and only then pulls the sheet down. Outside a sheet it is a plain ScrollView.
 */
export const SheetScrollView = ({
  children,
  ...props
}: ScrollViewProps & { children: ReactNode }) => {
  const sheet = useContext(SheetScrollContext);
  const fallbackY = useSharedValue(0);
  const innerY = sheet?.innerY ?? fallbackY;

  useEffect(
    // An unmounted list must not keep the sheet thinking it is scrolled
    () => () => {
      innerY.value = 0;
    },
    [innerY]
  );

  const onScroll = useAnimatedScrollHandler(e => {
    innerY.value = e.contentOffset.y;
  });

  const native = useMemo(
    () => (sheet ? Gesture.Native().simultaneousWithExternalGesture(sheet.drag) : Gesture.Native()),
    [sheet]
  );

  const list = (
    <Animated.ScrollView
      {...props}
      onScroll={onScroll}
      scrollEventThrottle={16}
      nestedScrollEnabled
      // A bounce at the top would swallow the drag that should move the sheet
      bounces={sheet ? false : props.bounces}
      overScrollMode={sheet ? "never" : props.overScrollMode}
    >
      {children}
    </Animated.ScrollView>
  );
  return sheet ? <GestureDetector gesture={native}>{list}</GestureDetector> : list;
};

/**
 * Bottom sheet that closes by dragging down from anywhere on it (handle, header or content),
 * by tapping the backdrop, or with the Android back button. The drag only takes over when every
 * scroll view under it is at the top and the finger moves down; otherwise the content scrolls.
 * `locked` keeps it open while an action runs (no drag, backdrop or back button).
 * `overlay` is drawn over the whole sheet (handle and padding included), e.g. a dimmed menu.
 * `onBack` replaces closing on the Android back button, for sheets with views inside that it
 * should step back through first.
 * `fill` is for content that scrolls itself (a SheetScrollView list): it fills the sheet without
 * the sheet's own ScrollView around it, so there is one scroller and the drag can always reach
 * the top. A list nested in the sheet's ScrollView kept the sheet from closing.
 */
export const Sheet = ({
  visible,
  onClose,
  children,
  tall = false,
  locked = false,
  fill = false,
  onBack,
  overlay,
}: {
  visible: boolean;
  onClose: () => void;
  onBack?: () => void;
  overlay?: ReactNode;
  children: ReactNode;
  tall?: boolean;
  locked?: boolean;
  fill?: boolean;
}) => {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const translateY = useSharedValue(0);
  // Offsets of the sheet's own ScrollView and of an inner SheetScrollView (if any)
  const scrollY = useSharedValue(0);
  const innerY = useSharedValue(0);
  // Finger travel spent scrolling the content back to the top; the sheet follows only what comes after
  const dragStart = useSharedValue(0);

  useEffect(() => {
    if (visible) translateY.value = 0;
  }, [visible, translateY]);

  const close = () => {
    if (!locked) onClose();
  };
  // Callers pass a fresh onClose each render; a ref keeps the gesture from being rebuilt for it
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const closeFromDrag = useCallback(() => onCloseRef.current(), []);

  const onScroll = useAnimatedScrollHandler(e => {
    scrollY.value = e.contentOffset.y;
  });

  const settle = reduceMotion ? 0 : 200;
  const drag = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!locked)
        // Only a downward drag activates; upward and sideways moves stay with the lists and controls
        .activeOffsetY(10)
        .failOffsetX([-20, 20])
        .onStart(() => {
          dragStart.value = 0;
        })
        .onUpdate(e => {
          // While any list is still scrolled, the finger scrolls it; the sheet waits for the top
          if (scrollY.value > 0 || innerY.value > 0) {
            dragStart.value = e.translationY;
            return;
          }
          const next = Math.max(0, e.translationY - dragStart.value);
          if (translateY.value === 0 && next > 0) runOnJS(dismissKeyboard)();
          translateY.value = next;
        })
        .onEnd(e => {
          const flicked = translateY.value > 0 && e.velocityY > CLOSE_VELOCITY;
          if (translateY.value > CLOSE_DISTANCE || flicked) {
            translateY.value = withTiming(1000, { duration: settle }, finished => {
              if (finished) runOnJS(closeFromDrag)();
            });
          } else {
            translateY.value = withTiming(0, { duration: settle });
          }
        }),
    [locked, closeFromDrag, settle, dragStart, scrollY, innerY, translateY]
  );
  const scroll = useMemo(() => Gesture.Native().simultaneousWithExternalGesture(drag), [drag]);
  const context = useMemo(() => ({ drag, innerY }), [drag, innerY]);

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Modal
      visible={visible}
      onRequestClose={() => {
        if (locked) return;
        if (onBack) onBack();
        else onClose();
      }}
      transparent
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
    >
      {/* A Modal is its own native root, so gestures inside it need their own root view */}
      <GestureHandlerRootView style={{ flex: 1 }}>
        <KeyboardAvoidingView behavior="padding" className="justify-end flex-1">
          <Pressable
            accessibilityLabel="Close"
            onPress={close}
            className="absolute inset-0 bg-neutral-950/80"
          />
          <GestureDetector gesture={drag}>
            <Animated.View
              style={[
                {
                  paddingHorizontal: 20,
                  borderTopLeftRadius: 28,
                  borderTopRightRadius: 28,
                  backgroundColor: "#222221",
                  paddingBottom: insets.bottom + 20,
                  maxHeight: "92%",
                  height: tall ? "92%" : undefined,
                },
                sheetStyle,
              ]}
            >
              {/* Grab handle: a tall touch strip with a visible bar, so the drag has an obvious home */}
              <View
                accessible
                accessibilityRole="button"
                accessibilityLabel="Close sheet"
                accessibilityHint="Drag down to close"
                accessibilityState={{ disabled: locked }}
                accessibilityActions={[{ name: "activate" }, { name: "escape" }]}
                onAccessibilityAction={close}
                className="items-center pt-3 pb-4"
              >
                <View
                  className="w-12 h-[6px] rounded-full bg-[#5a5a5e]"
                  style={{ opacity: locked ? 0.4 : 1 }}
                />
              </View>
              <SheetScrollContext.Provider value={context}>
                {fill ? (
                  <View style={{ flex: 1 }}>{children}</View>
                ) : (
                  <GestureDetector gesture={scroll}>
                    <Animated.ScrollView
                      keyboardShouldPersistTaps="handled"
                      contentContainerStyle={{ gap: 16 }}
                      onScroll={onScroll}
                      scrollEventThrottle={16}
                      bounces={false}
                      overScrollMode="never"
                    >
                      {children}
                    </Animated.ScrollView>
                  </GestureDetector>
                )}
              </SheetScrollContext.Provider>
              {overlay != null && (
                <View
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    borderTopLeftRadius: 28,
                    borderTopRightRadius: 28,
                    overflow: "hidden",
                  }}
                >
                  {overlay}
                </View>
              )}
            </Animated.View>
          </GestureDetector>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
};
