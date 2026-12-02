import React, { ReactNode, useEffect } from "react";
import { KeyboardAvoidingView, Modal, Pressable, View } from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Drag further than this, or flick down faster, and the sheet closes
const CLOSE_DISTANCE = 120;
const CLOSE_VELOCITY = 800;

export const Sheet = ({
  visible,
  onClose,
  children,
  tall = false,
  swipeToClose = false,
}: {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  tall?: boolean;
  /** Drag down from the top of the content to close; off for sheets with their own inner scroll lists */
  swipeToClose?: boolean;
}) => {
  const insets = useSafeAreaInsets();
  const translateY = useSharedValue(0);
  const scrollY = useSharedValue(0);
  // Finger travel spent scrolling the content back to the top; the sheet follows only what comes after
  const dragStart = useSharedValue(0);

  useEffect(() => {
    if (visible) translateY.value = 0;
  }, [visible, translateY]);

  const onScroll = useAnimatedScrollHandler(e => {
    scrollY.value = e.contentOffset.y;
  });

  const scroll = Gesture.Native();
  const drag = Gesture.Pan()
    .enabled(swipeToClose)
    // Only a downward drag activates; upward and sideways moves stay with the ScrollView and controls
    .activeOffsetY(10)
    .failOffsetX([-20, 20])
    .simultaneousWithExternalGesture(scroll)
    .onStart(() => {
      dragStart.value = 0;
    })
    .onUpdate(e => {
      if (scrollY.value > 0) {
        dragStart.value = e.translationY;
        return;
      }
      translateY.value = Math.max(0, e.translationY - dragStart.value);
    })
    .onEnd(e => {
      const flicked = translateY.value > 0 && e.velocityY > CLOSE_VELOCITY;
      if (translateY.value > CLOSE_DISTANCE || flicked) {
        translateY.value = withTiming(1000, { duration: 200 }, finished => {
          if (finished) runOnJS(onClose)();
        });
      } else {
        translateY.value = withTiming(0, { duration: 200 });
      }
    });

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Modal
      visible={visible}
      onRequestClose={onClose}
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
            onPress={onClose}
            className="absolute inset-0 bg-neutral-950/80"
          />
          <GestureDetector gesture={drag}>
            <Animated.View
              style={[
                {
                  paddingHorizontal: 20,
                  paddingTop: 10,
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
              <View className="self-center w-9 h-[5px] mb-5 rounded-full bg-[#48484a]" />
              <GestureDetector gesture={scroll}>
                <Animated.ScrollView
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={{ gap: 16 }}
                  onScroll={onScroll}
                  scrollEventThrottle={16}
                  // A bounce at the top would swallow the drag that should move the sheet
                  bounces={!swipeToClose}
                  overScrollMode={swipeToClose ? "never" : "auto"}
                >
                  {children}
                </Animated.ScrollView>
              </GestureDetector>
            </Animated.View>
          </GestureDetector>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
};
