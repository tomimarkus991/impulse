import { usePathname } from "expo-router";
import { Directory, File, Paths } from "expo-file-system";
import { ReactNode, RefObject, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View, ViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { captureRef } from "react-native-view-shot";
import { getActiveWorkout, loadSession } from "../db/workoutSession";
import { getStoredRestTimer } from "../workout/restTimerStore";

// Dev-only bug reports: tap the dot, then tap what looks wrong. Each report is a
// screenshot with the tap circled plus a JSON file, saved to <documents>/reports.
// A Modal is its own native window, so each one wraps its content in a ReportRoot too.
const RING = 56;

type Mode = "idle" | "picking" | "capturing" | "saved";

const nextFrame = () => new Promise(resolve => requestAnimationFrame(() => resolve(null)));

// The same hit test the dev menu's element inspector runs, called straight on the
// React DevTools hook that dev builds install (RN keeps its own helper private).
type Renderer = {
  rendererConfig?: {
    getInspectorDataForViewAtPoint?: (
      root: ViewInstance,
      x: number,
      y: number,
      callback: (data: { hierarchy: { name?: string | null }[] }) => void
    ) => void;
  };
};

const componentsAt = (root: ViewInstance | null, x: number, y: number) =>
  new Promise<string[]>(resolve => {
    const hook = (
      globalThis as { __REACT_DEVTOOLS_GLOBAL_HOOK__?: { renderers: Map<unknown, Renderer> } }
    ).__REACT_DEVTOOLS_GLOBAL_HOOK__;
    if (!root || !hook) return resolve([]);
    let done = false;
    for (const renderer of hook.renderers.values()) {
      renderer.rendererConfig?.getInspectorDataForViewAtPoint?.(root, x, y, data => {
        if (done || data.hierarchy.length === 0) return;
        done = true;
        resolve(data.hierarchy.map(h => h.name ?? "?"));
      });
    }
    // Callbacks are synchronous on Fabric; give up rather than hang a report
    setTimeout(() => !done && resolve([]), 500);
  });

const saveReport = async (
  root: ViewInstance,
  route: string,
  x: number,
  y: number,
  components: string[]
) => {
  const dir = new Directory(Paths.document, "reports");
  dir.create({ idempotent: true });
  const id = new Date().toISOString().replace(/[:.]/g, "-");

  const shot = new File(await captureRef(root, { format: "png", result: "tmpfile" }));
  shot.move(new File(dir, `${id}.png`));

  const active = await getActiveWorkout();
  const report = {
    time: new Date().toISOString(),
    route,
    tap: { x: Math.round(x), y: Math.round(y) },
    // Root to tapped element; the last names are the most specific
    components,
    restTimer: getStoredRestTimer(),
    workout: active ? await loadSession(active.id) : null,
  };
  const json = new File(dir, `${id}.json`);
  json.create();
  json.write(JSON.stringify(report, null, 2));
};

/** Wraps the app so reports can hit-test it. Renders only the children outside dev. */
export const ReportRoot = ({ children }: { children: ReactNode }) => {
  const root = useRef<ViewInstance>(null);
  if (!__DEV__) return <>{children}</>;
  return (
    <View ref={root} collapsable={false} style={styles.root}>
      {children}
      <ReportOverlay root={root} />
    </View>
  );
};

const ReportOverlay = ({ root }: { root: RefObject<ViewInstance | null> }) => {
  const route = usePathname();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>("idle");
  const [tap, setTap] = useState<{ x: number; y: number } | null>(null);

  const report = async (x: number, y: number) => {
    setTap({ x, y });
    setMode("capturing");
    // Let the picking layer and dot unmount and the ring draw before the screenshot
    await nextFrame();
    await nextFrame();
    try {
      // The picking layer is gone by now, so the hit test reaches the app beneath
      const components = await componentsAt(root.current, x, y);
      if (!root.current) throw new Error("No root to capture");
      await saveReport(root.current, route, x, y, components);
      setMode("saved");
    } catch (e) {
      console.warn("Report failed", e);
      setMode("idle");
    }
    setTap(null);
    setTimeout(() => setMode(m => (m === "saved" ? "idle" : m)), 900);
  };

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {mode === "picking" && (
        <Pressable
          style={[StyleSheet.absoluteFill, styles.picking]}
          onPress={e => report(e.nativeEvent.pageX, e.nativeEvent.pageY)}
          onLongPress={() => setMode("idle")}
        >
          <Text style={[styles.hint, { top: insets.top + 8 }]}>
            Tap what looks wrong · hold to cancel
          </Text>
        </Pressable>
      )}
      {tap && (
        <View
          pointerEvents="none"
          style={[styles.ring, { left: tap.x - RING / 2, top: tap.y - RING / 2 }]}
        />
      )}
      {mode !== "capturing" && (
        <Pressable
          accessibilityLabel="Report a bug"
          hitSlop={10}
          onPress={() => setMode(m => (m === "picking" ? "idle" : "picking"))}
          style={[
            styles.dot,
            { top: insets.top + 64 },
            mode === "picking" && styles.dotActive,
            mode === "saved" && styles.dotSaved,
          ]}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  picking: { backgroundColor: "rgba(255,59,48,0.06)" },
  hint: {
    position: "absolute",
    alignSelf: "center",
    color: "#fff",
    backgroundColor: "rgba(0,0,0,0.75)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    fontSize: 13,
    overflow: "hidden",
  },
  ring: {
    position: "absolute",
    width: RING,
    height: RING,
    borderRadius: RING / 2,
    borderWidth: 4,
    borderColor: "#ff3b30",
  },
  dot: {
    position: "absolute",
    right: 6,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "rgba(255,59,48,0.45)",
  },
  dotActive: { backgroundColor: "#ff3b30", transform: [{ scale: 1.4 }] },
  dotSaved: { backgroundColor: "#34c759" },
});
