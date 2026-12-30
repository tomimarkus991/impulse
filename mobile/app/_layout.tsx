import { setDefaultOptions } from "date-fns";
import { drizzle } from "drizzle-orm/expo-sqlite";
import { useMigrations } from "drizzle-orm/expo-sqlite/migrator";
import { useFonts } from "expo-font";
import * as Notifications from "expo-notifications";
import { DarkTheme, router, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import * as SQLite from "expo-sqlite";
import React, { useEffect, useState } from "react";
import { AppState } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "react-native-reanimated";
import "../global.css";
import migrations from "../src/drizzle/migrations";
import { OngoingWorkoutNotification } from "../src/components/workout/OngoingWorkoutNotification";
import { ActiveWorkoutPromptHost } from "../src/components/workout/ActiveWorkoutPrompt";
import { OverlayWorkoutBubble } from "../src/components/workout/OverlayWorkoutBubble";
import { WorkoutBubble } from "../src/components/workout/WorkoutBubble";
import { ModalProvider } from "../src/hooks/ModalContext";
import { ensureRestPreset } from "../src/db/presets";
import { presetsTable, workoutsTable } from "../src/db/schema";
import { REST_COLOR, REST_TITLE } from "../src/utils/presets";
import { isOnboardingDone, markOnboardingDone } from "../src/settings/onboarding";
import { seedExercises } from "../src/db/seed/seedExercises";
import { syncLeftRightCheck } from "../src/db/seed/leftRightCheck";
import { EventProvider, useEvent } from "../src/hooks/EventContext";
import { SelectProvider } from "../src/hooks/SelectContext";
import { ReportRoot } from "../src/devReport/ReportOverlay";
import { setupNotifications } from "../src/notifications/dailyDigest";
import { rescheduleReminders } from "../src/notifications/rescheduleReminders";
import { MEASURE_TYPE } from "../src/notifications/measureReminder";
import { watchWeighIns } from "../src/notifications/weighInNotifications";
import { WEIGH_IN_TYPE } from "../src/notifications/weighInReminder";
import { LightOfferNotificationOpener } from "../src/components/workout/LightOfferOpener";
import { uploadSnapshot } from "../src/sync/upload";
import {
  PAUSED_NOTIFICATION_TYPE,
  UNFINISHED_NOTIFICATION_TYPE,
} from "../src/workout/unfinishedReminder";
import { useRestTimer } from "../src/workout/useRestTimer";
import { CelebrationHost } from "../src/components/achievements/CelebrationHost";

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from "expo-router";

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

const expo = SQLite.openDatabaseSync("db.db");

export const db = drizzle(expo);

// A screen that paints a frame late shows the navigator's background; the light default flashed white
const navigationTheme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: "#151514", card: "#151514" },
};

export default function RootLayout() {
  const { success } = useMigrations(db, migrations);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (!success) return;

    (async () => {
      const existing = await db.select().from(presetsTable).limit(1);

      // A fresh install gets no Warm-up preset: the ready warm-up cards and timer replace it.
      // Phones that already had presets keep the one migration 0025 added
      if (existing.length === 0) {
        await db.insert(presetsTable).values([
          { id: 1, title: "Push", color: "#312E81", pinned: true, position: 1 },
          { id: 2, title: "Pull", color: "#BE6404", pinned: true, position: 2 },
          { id: 3, title: "Legs", color: "#1e3a8a", pinned: true, position: 3 },
          { id: 4, title: REST_TITLE, color: REST_COLOR, pinned: true, position: 4 },
        ]);
      }
      await ensureRestPreset();
      await seedExercises();
      syncLeftRightCheck();
      // An install updating from before the first-launch steps already has workouts: it skips them
      if (!isOnboardingDone()) {
        const anyWorkout = await db.select({ id: workoutsTable.id }).from(workoutsTable).limit(1);
        if (anyWorkout.length) markOnboardingDone();
      }
      setInitialized(true);
    })();
  }, [success]);

  const [loaded, error] = useFonts({
    "Arimo-Bold": require("../assets/fonts/Arimo-Bold.ttf"),
    "Rubik-Black": require("../assets/fonts/Rubik-Black.ttf"),
    "Rubik-BlackItalic": require("../assets/fonts/Rubik-BlackItalic.ttf"),
    "Rubik-Bold": require("../assets/fonts/Rubik-Bold.ttf"),
    "Rubik-BoldItalic": require("../assets/fonts/Rubik-BoldItalic.ttf"),
    "Rubik-ExtraBold": require("../assets/fonts/Rubik-ExtraBold.ttf"),
    "Rubik-ExtraBoldItalic": require("../assets/fonts/Rubik-ExtraBoldItalic.ttf"),
    "Rubik-Italic": require("../assets/fonts/Rubik-Italic.ttf"),
    "Rubik-Light": require("../assets/fonts/Rubik-Light.ttf"),
    "Rubik-LightItalic": require("../assets/fonts/Rubik-LightItalic.ttf"),
    "Rubik-Medium": require("../assets/fonts/Rubik-Medium.ttf"),
    "Rubik-MediumItalic": require("../assets/fonts/Rubik-MediumItalic.ttf"),
    "Rubik-Regular": require("../assets/fonts/Rubik-Regular.ttf"),
    "Rubik-SemiBold": require("../assets/fonts/Rubik-SemiBold.ttf"),
    "Rubik-SemiBoldItalic": require("../assets/fonts/Rubik-SemiBoldItalic.ttf"),
  });

  setDefaultOptions({
    weekStartsOn: 1,
  });

  // Expo Router uses Error Boundaries to catch errors in the navigation tree.
  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  if (!initialized) return null;

  return <RootLayoutNav />;
}

const WorkoutStatusLoader = () => {
  const { reloadWorkoutStatus } = useEvent();
  useEffect(() => {
    reloadWorkoutStatus();
  }, []);
  return null;
};

const RestTimerWatcher = () => {
  useRestTimer(true);
  return null;
};

/**
 * Tapping the "still running" notification opens that workout, and "measure tomorrow" opens the
 * measurement flow, also when it launched the app. The morning weigh-in opens Progress's weigh-in sheet.
 */
const UnfinishedNotificationOpener = () => {
  useEffect(() => {
    const open = (response: Notifications.NotificationResponse | null) => {
      const data = response?.notification.request.content.data;
      if (data?.type === MEASURE_TYPE) {
        Notifications.clearLastNotificationResponse();
        // navigate, not push: a tap while already measuring keeps the open flow instead of stacking one
        router.navigate("/measure");
        return;
      }
      if (data?.type === WEIGH_IN_TYPE) {
        Notifications.clearLastNotificationResponse();
        router.navigate({ pathname: "/(tabs)/progress", params: { weighIn: "1" } });
        return;
      }
      // "Paused 2 h" opens it too: the workout screen resumes it and welcomes the user back
      const ours =
        data?.type === UNFINISHED_NOTIFICATION_TYPE || data?.type === PAUSED_NOTIFICATION_TYPE;
      if (!ours || typeof data.workoutId !== "string") return;
      // Handled once: a later launch must not open it again
      Notifications.clearLastNotificationResponse();
      router.push(`/workout/${data.workoutId}`);
    };
    open(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, []);
  return null;
};

function RootLayoutNav() {
  useEffect(() => {
    (async () => {
      // Channels only: the permission is asked on the first-launch steps or a Settings switch
      await setupNotifications();
      rescheduleReminders();
      uploadSnapshot();
    })();

    const subscription = AppState.addEventListener("change", state => {
      if (state === "active") {
        // Notifications may have been allowed in the system settings meanwhile
        rescheduleReminders();
        uploadSnapshot();
      }
    });

    const unwatch = watchWeighIns();

    return () => {
      subscription.remove();
      unwatch();
    };
  }, []);

  return (
    <>
      <GestureHandlerRootView>
        <EventProvider>
          <WorkoutStatusLoader />
          <RestTimerWatcher />
          <OngoingWorkoutNotification />
          <ModalProvider>
            <SelectProvider>
              <ReportRoot>
                <ThemeProvider value={navigationTheme}>
                  <Stack>
                    <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                    <Stack.Screen
                      name="onboarding"
                      options={{ headerShown: false, gestureEnabled: false }}
                    />
                    <Stack.Screen name="settings" options={{ headerShown: false }} />
                    <Stack.Screen name="measure" options={{ headerShown: false }} />
                    <Stack.Screen name="measurements" options={{ headerShown: false }} />
                    <Stack.Screen name="equipment" options={{ headerShown: false }} />
                    <Stack.Screen name="presets/[id]" options={{ headerShown: false }} />
                    <Stack.Screen name="groups/[id]" options={{ headerShown: false }} />
                    <Stack.Screen name="share/[code]" options={{ headerShown: false }} />
                    <Stack.Screen name="paste-workout" options={{ headerShown: false }} />
                    <Stack.Screen
                      name="workout/[id]"
                      options={{ headerShown: false, gestureEnabled: false }}
                    />
                    <Stack.Screen name="progress/[exerciseId]" options={{ headerShown: false }} />
                    <Stack.Screen name="progress/latest" options={{ headerShown: false }} />
                    <Stack.Screen name="progress/year" options={{ headerShown: false }} />
                    <Stack.Screen name="progress/warning/[key]" options={{ headerShown: false }} />
                    <Stack.Screen name="progress/body/[spot]" options={{ headerShown: false }} />
                    <Stack.Screen name="achievements/index" options={{ headerShown: false }} />
                    <Stack.Screen name="achievements/[id]" options={{ headerShown: false }} />
                  </Stack>
                </ThemeProvider>
                <WorkoutBubble />
                <OverlayWorkoutBubble />
                <ActiveWorkoutPromptHost />
                <UnfinishedNotificationOpener />
                <LightOfferNotificationOpener />
                <CelebrationHost />
              </ReportRoot>
            </SelectProvider>
          </ModalProvider>
        </EventProvider>
      </GestureHandlerRootView>
    </>
  );
}
