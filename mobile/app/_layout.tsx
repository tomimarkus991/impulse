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
import { presetsTable, templateItemsTable } from "../src/db/schema";
import { newId } from "../src/db/ids";
import { REST_COLOR, REST_TITLE } from "../src/utils/presets";
import { WARMUP_COLOR, WARMUP_TITLE, warmupTemplateRows } from "../src/workout/warmupRoutine";
import { seedExercises } from "../src/db/seed/seedExercises";
import { EventProvider, useEvent } from "../src/hooks/EventContext";
import { SelectProvider } from "../src/hooks/SelectContext";
import { ReportRoot } from "../src/devReport/ReportOverlay";
import { rescheduleDailyDigest, setupNotifications } from "../src/notifications/dailyDigest";
import { rescheduleBodyLogReminders } from "../src/notifications/bodyLogNotifications";
import { rescheduleLightOffers } from "../src/notifications/lightOfferNotifications";
import { LightOfferNotificationOpener } from "../src/components/workout/LightOfferOpener";
import { uploadSnapshot } from "../src/sync/upload";
import {
  syncUnfinishedReminder,
  UNFINISHED_NOTIFICATION_TYPE,
} from "../src/workout/unfinishedReminder";
import { useRestTimer } from "../src/workout/useRestTimer";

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

      if (existing.length === 0) {
        await db.insert(presetsTable).values([
          { id: 1, title: "Push", color: "#312E81", pinned: true, position: 1 },
          { id: 2, title: "Pull", color: "#BE6404", pinned: true, position: 2 },
          { id: 3, title: "Legs", color: "#1e3a8a", pinned: true, position: 3 },
          { id: 4, title: REST_TITLE, color: REST_COLOR, pinned: true, position: 4 },
          // Ready-made, in the presets list; phones that had presets got it from migration 0025
          { id: 5, title: WARMUP_TITLE, color: WARMUP_COLOR },
        ]);
        await db.insert(templateItemsTable).values(warmupTemplateRows(5, newId));
      }
      await ensureRestPreset();
      await seedExercises();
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

/** Tapping the "still running" notification opens that workout, also when it launched the app. */
const UnfinishedNotificationOpener = () => {
  useEffect(() => {
    const open = (response: Notifications.NotificationResponse | null) => {
      const data = response?.notification.request.content.data;
      if (data?.type !== UNFINISHED_NOTIFICATION_TYPE || typeof data.workoutId !== "string") return;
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
      await setupNotifications();
      rescheduleDailyDigest();
      rescheduleBodyLogReminders();
      rescheduleLightOffers();
      // The permission prompt may have just been answered; retry a reminder that couldn't be set
      syncUnfinishedReminder();
      uploadSnapshot();
    })();

    const subscription = AppState.addEventListener("change", state => {
      if (state === "active") {
        rescheduleDailyDigest();
        rescheduleBodyLogReminders();
        rescheduleLightOffers();
        // Notifications may have been allowed in the system settings meanwhile
        syncUnfinishedReminder();
        uploadSnapshot();
      }
    });

    return () => subscription.remove();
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
                    <Stack.Screen name="settings" options={{ headerShown: false }} />
                    <Stack.Screen name="equipment" options={{ headerShown: false }} />
                    <Stack.Screen name="exercises" options={{ headerShown: false }} />
                    <Stack.Screen name="presets/[id]" options={{ headerShown: false }} />
                    <Stack.Screen
                      name="workout/[id]"
                      options={{ headerShown: false, gestureEnabled: false }}
                    />
                    <Stack.Screen name="progress/[exerciseId]" options={{ headerShown: false }} />
                    <Stack.Screen name="progress/latest" options={{ headerShown: false }} />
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
              </ReportRoot>
            </SelectProvider>
          </ModalProvider>
        </EventProvider>
      </GestureHandlerRootView>
    </>
  );
}
