import { ReportRoot } from "../../devReport/ReportOverlay";
import React, {
  createContext,
  ReactElement,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type MutableRefObject,
} from "react";
import {
  FlatListProps,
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
  Easing,
  runOnJS,
  SharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { trackOpenSheet } from "./openSheets";
import { scrollMoved, sheetFollows } from "./sheetDrag";

/** The sheet's colour, for panels drawn over its content */
export const SHEET_COLOR = "#222221";
/** The sheet's side padding */
const SIDE = 20;
/** Room under the last item inside the scroller, for its shadow; taken off the sheet's own padding */
const BOTTOM_ROOM = 14;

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
type SheetScroll = {
  drag: GestureType;
  innerY: SharedValue<number>;
  /** True while a finger is down on a scroll view in the sheet */
  onList: SharedValue<boolean>;
  layer: SheetLayer;
};
/** A panel over the sheet's content that the drag moves instead of the sheet (useSheetLayer) */
type SheetLayer = {
  y: SharedValue<number>;
  on: SharedValue<boolean>;
  close: MutableRefObject<(() => void) | null>;
};
const SheetScrollContext = createContext<SheetScroll | null>(null);

/**
 * A vertical ScrollView for lists inside a Sheet (e.g. ExercisePicker). Inside a sheet it scrolls
 * together with the sheet's drag and reports its offset, so a downward drag scrolls the list back
 * to the top first and only then pulls the sheet down. Outside a sheet it is a plain ScrollView.
 */
/**
 * For a panel laid over the sheet's content, like an exercise's info: while it is mounted, a
 * drag down moves the panel instead of the sheet, and a long enough drag slides it away and calls
 * `onClose`. The content under it stays put, so it reads as closing that page, not the sheet.
 * Returns the style that moves the panel, and `dismiss`, which slides it away the same way before
 * calling `onClose` (for its close button). Outside a sheet only `dismiss` moves it.
 */
export const useSheetLayer = (onClose: () => void) => {
  const sheet = useContext(SheetScrollContext);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    if (!sheet) return;
    const { layer } = sheet;
    layer.y.value = 0;
    layer.on.value = true;
    layer.close.current = () => onCloseRef.current();
    return () => {
      layer.on.value = false;
      layer.y.value = 0;
      layer.close.current = null;
    };
  }, [sheet]);
  const fallbackY = useSharedValue(0);
  const y = sheet?.layer.y ?? fallbackY;
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));

  const reduceMotion = useReducedMotion();
  // A second close while it slides (a double tap, back pressed twice) would close twice
  const leaving = useRef(false);
  const finish = useCallback(() => onCloseRef.current(), []);
  const dismiss = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    if (reduceMotion) return finish();
    y.value = withTiming(LAYER_OUT, { duration: 220, easing: Easing.in(Easing.cubic) }, done => {
      if (done) runOnJS(finish)();
    });
  }, [reduceMotion, finish, y]);
  return { style, dismiss };
};

/** True inside a Sheet, where a pushed route would open behind the sheet's Modal */
export const useInSheet = () => useContext(SheetScrollContext) != null;

/** Far enough down to be off screen on any phone */
const LAYER_OUT = 1000;

/** A scroll view's own gesture, telling the sheet while a finger is down on it */
const listGesture = (onList: SharedValue<boolean>) =>
  Gesture.Native()
    .onBegin(() => {
      onList.value = true;
    })
    .onFinalize(() => {
      onList.value = false;
    });

/** The scroll handling SheetScrollView and SheetFlatList share. */
const useSheetScroll = () => {
  const sheet = useContext(SheetScrollContext);
  const fallbackY = useSharedValue(0);
  // innerY is the sum of every list's offset in the sheet, so a panel over a list (the filter
  // over the picker) doesn't overwrite the list's offset; each list adds only its own change
  const innerY = sheet?.innerY ?? fallbackY;
  const ownY = useSharedValue(0);

  useEffect(
    // An unmounted list must not keep the sheet thinking it is scrolled
    () => () => {
      innerY.value = Math.max(0, innerY.value - ownY.value);
      ownY.value = 0;
    },
    [innerY, ownY]
  );

  const onScroll = useAnimatedScrollHandler(e => {
    const y = Math.max(0, e.contentOffset.y);
    innerY.value = Math.max(0, innerY.value + y - ownY.value);
    ownY.value = y;
  });

  const native = useMemo(() => {
    if (!sheet) return Gesture.Native();
    const { onList } = sheet;
    return listGesture(onList).simultaneousWithExternalGesture(sheet.drag);
  }, [sheet]);

  const scrollProps = {
    onScroll,
    scrollEventThrottle: 16,
    nestedScrollEnabled: true,
  };
  const wrap = (list: ReactElement) =>
    sheet ? <GestureDetector gesture={native}>{list}</GestureDetector> : list;
  return { inSheet: !!sheet, scrollProps, wrap };
};

export const SheetScrollView = ({
  children,
  ...props
}: ScrollViewProps & { children: ReactNode }) => {
  const { inSheet, scrollProps, wrap } = useSheetScroll();
  return wrap(
    <Animated.ScrollView
      {...props}
      {...scrollProps}
      // A bounce at the top would swallow the drag that should move the sheet
      bounces={inSheet ? false : props.bounces}
      overScrollMode={inSheet ? "never" : props.overScrollMode}
    >
      {children}
    </Animated.ScrollView>
  );
};

/**
 * SheetScrollView for long lists: a FlatList that only draws the rows near the screen, so a
 * list of hundreds of rows opens and scrolls without drawing them all.
 */
// Reanimated's FlatList doesn't take a custom CellRendererComponent
export const SheetFlatList = <T,>(props: Omit<FlatListProps<T>, "CellRendererComponent">) => {
  const { inSheet, scrollProps, wrap } = useSheetScroll();
  return wrap(
    <Animated.FlatList
      {...props}
      {...scrollProps}
      bounces={inSheet ? false : props.bounces}
      overScrollMode={inSheet ? "never" : props.overScrollMode}
    />
  );
};

/**
 * Bottom sheet that closes by dragging down from anywhere on it (handle, header or content),
 * by tapping the backdrop, or with the Android back button. The drag only takes over when every
 * scroll view under it is at the top and the finger moves down; otherwise the content scrolls.
 * `locked` keeps it open while an action runs (no drag, backdrop or back button).
 * `overlay` is drawn over the whole sheet (handle and padding included), e.g. a dimmed menu.
 * `stepBack` is for content with a view of its own on top (an exercise's info): a drag down or
 * the back button calls it first, and when it returns true it has closed that view, so the sheet
 * stays open.
 * `onBack` replaces closing on the Android back button, for sheets with views inside that it
 * should step back through first.
 * `fill` is for content that scrolls itself (a SheetScrollView list): it fills the sheet without
 * the sheet's own ScrollView around it, so there is one scroller and the drag can always reach
 * the top. A list nested in the sheet's ScrollView kept the sheet from closing.
 * `dragToClose={false}` turns the drag off for content that is dragged itself (rest-time wheels);
 * the backdrop and the back button still close it.
 */
export const Sheet = ({
  visible,
  onClose,
  children,
  tall = false,
  locked = false,
  fill = false,
  dragToClose = true,
  hideScrollbar = false,
  onBack,
  stepBack,
  overlay,
  front,
  onScrollStart,
}: {
  visible: boolean;
  onClose: () => void;
  onBack?: () => void;
  stepBack?: () => boolean;
  overlay?: ReactNode;
  /** Drawn above the whole sheet, e.g. a toast, which would otherwise hide behind the Modal */
  front?: ReactNode;
  children: ReactNode;
  tall?: boolean;
  locked?: boolean;
  fill?: boolean;
  dragToClose?: boolean;
  /** No scroll bar down the side while the content scrolls */
  hideScrollbar?: boolean;
  /** The content starts to scroll: a coach mark in `front` hides (roadmap 9 ②) */
  onScrollStart?: () => void;
}) => {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const translateY = useSharedValue(0);
  // Offsets of the sheet's own ScrollView and of an inner SheetScrollView (if any)
  const scrollY = useSharedValue(0);
  const innerY = useSharedValue(0);
  // Finger travel spent scrolling the content back to the top; the sheet follows only what comes after
  const dragStart = useSharedValue(0);
  // Whether a finger is on a list now, and whether the current drag started on one
  const onList = useSharedValue(false);
  const fromList = useSharedValue(false);

  useEffect(() => {
    if (visible) translateY.value = 0;
  }, [visible, translateY]);
  // Counted while open, so a screen's coach marks wait behind it
  useEffect(() => (visible ? trackOpenSheet() : undefined), [visible]);

  const close = () => {
    if (!locked) onClose();
  };
  // Callers pass a fresh onClose each render; a ref keeps the gesture from being rebuilt for it
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const closeFromDrag = useCallback(() => onCloseRef.current(), []);
  // A panel over the content (useSheetLayer) that the drag moves instead of the sheet
  const layerY = useSharedValue(0);
  const layerOn = useSharedValue(false);
  const layerClose = useRef<(() => void) | null>(null);
  const closeLayer = useCallback(() => layerClose.current?.(), []);
  const stepBackRef = useRef(stepBack);
  stepBackRef.current = stepBack;
  const settle = reduceMotion ? 0 : 200;
  // A drag far enough to close: steps back inside the sheet if it can, else slides it away
  const dragClosed = useCallback(() => {
    if (stepBackRef.current?.()) {
      translateY.value = withTiming(0, { duration: settle });
      return;
    }
    translateY.value = withTiming(1000, { duration: settle }, finished => {
      if (finished) runOnJS(closeFromDrag)();
    });
  }, [closeFromDrag, settle, translateY]);

  const onScroll = useAnimatedScrollHandler({
    onScroll: e => {
      // Any move of the content, not only a drag's start: under the GestureDetector the drag-begin
      // event doesn't arrive on Android, and a fling or a shrinking sheet moves the content too
      if (onScrollStart && scrollMoved(scrollY.value, e.contentOffset.y)) runOnJS(onScrollStart)();
      scrollY.value = e.contentOffset.y;
    },
    onBeginDrag: () => {
      if (onScrollStart) runOnJS(onScrollStart)();
    },
  });

  const drag = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!locked && dragToClose)
        // Only a downward drag activates; upward and sideways moves stay with the lists and controls
        .activeOffsetY(10)
        .failOffsetX([-20, 20])
        .onStart(() => {
          dragStart.value = 0;
          fromList.value = onList.value;
        })
        .onUpdate(e => {
          // A drag on a scrolled list scrolls it; the sheet waits for the top. From the handle or
          // header nothing scrolls, so the sheet follows at once
          const follows = sheetFollows({
            fromList: fromList.value,
            scrollY: scrollY.value,
            innerY: innerY.value,
          });
          if (!follows) {
            dragStart.value = e.translationY;
            return;
          }
          const next = Math.max(0, e.translationY - dragStart.value);
          const moving = layerOn.value ? layerY : translateY;
          if (moving.value === 0 && next > 0) runOnJS(dismissKeyboard)();
          moving.value = next;
        })
        .onEnd(e => {
          const moving = layerOn.value ? layerY : translateY;
          const flicked = moving.value > 0 && e.velocityY > CLOSE_VELOCITY;
          const far = moving.value > CLOSE_DISTANCE || flicked;
          if (!far) moving.value = withTiming(0, { duration: settle });
          else if (layerOn.value)
            layerY.value = withTiming(LAYER_OUT, { duration: settle }, finished => {
              if (finished) runOnJS(closeLayer)();
            });
          else runOnJS(dragClosed)();
        }),
    [
      locked,
      dragToClose,
      dragClosed,
      closeLayer,
      settle,
      dragStart,
      onList,
      fromList,
      scrollY,
      innerY,
      translateY,
      layerY,
      layerOn,
    ]
  );
  const scroll = useMemo(
    () => listGesture(onList).simultaneousWithExternalGesture(drag),
    [drag, onList]
  );
  const context = useMemo(
    () => ({ drag, innerY, onList, layer: { y: layerY, on: layerOn, close: layerClose } }),
    [drag, innerY, onList, layerY, layerOn]
  );

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Modal
      visible={visible}
      onRequestClose={() => {
        if (locked || stepBack?.()) return;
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
        <ReportRoot>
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
                    paddingHorizontal: SIDE,
                    borderTopLeftRadius: 28,
                    borderTopRightRadius: 28,
                    backgroundColor: SHEET_COLOR,
                    paddingBottom: insets.bottom + (fill ? 20 : 20 - BOTTOM_ROOM),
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
                        // The scroller spans the sheet's side padding and holds it itself, so
                        // button shadows at the edges aren't clipped by it
                        style={{ marginHorizontal: -SIDE }}
                        contentContainerStyle={{
                          gap: 16,
                          paddingHorizontal: SIDE,
                          paddingBottom: BOTTOM_ROOM,
                        }}
                        onScroll={onScroll}
                        scrollEventThrottle={16}
                        bounces={false}
                        overScrollMode="never"
                        showsVerticalScrollIndicator={!hideScrollbar}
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
          {front}
        </ReportRoot>
      </GestureHandlerRootView>
    </Modal>
  );
};
