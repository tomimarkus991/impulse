import { Icon } from "../src/components/ui/Icon";
import { format, set } from "date-fns";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { Alert, Linking, Platform, Pressable, ScrollView, Switch, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Backup, BackupError } from "../src/backup/backup";
import {
  pickBackup,
  restoreBackup,
  saveBackupToFolder,
  shareBackup,
} from "../src/backup/fileBackup";
import { P } from "../src/components/P";
import { AskSheet } from "../src/components/ui/AskSheet";
import { cardLift, RealButton } from "../src/components/ui/RealButton";
import { ScreenHeader } from "../src/components/ui/ScreenHeader";
import { onDataChanged } from "../src/data/onDataChanged";
import { loadPresets } from "../src/db/presets";
import { useEvent } from "../src/hooks/EventContext";
import {
  rescheduleDailyDigest,
  sendTestNotification,
  askNotifications,
} from "../src/notifications/dailyDigest";
import { rescheduleBodyLogReminders } from "../src/notifications/bodyLogNotifications";
import { FALLBACK_OFFER } from "../src/notifications/lightOffer";
import { rescheduleLightOffers } from "../src/notifications/lightOfferNotifications";
import { rescheduleWeighInReminders } from "../src/notifications/weighInNotifications";
import { toggleWeighInDay } from "../src/notifications/weighInReminder";
import type { DigestTime } from "../src/notifications/digest";
import { rescheduleNextWorkoutNudge } from "../src/notifications/nextWorkoutNudge";
import {
  getNotificationSettings,
  NotificationSettings,
  saveNotificationSettings,
} from "../src/settings/notificationSettings";
import { AccountSection } from "../src/settings/AccountSection";
import {
  canDrawOverlays,
  hasOverlayBubble,
  openOverlaySettings,
} from "../modules/workout-notification";
import {
  setOverlayPref,
  useOverlayAllowed,
  useOverlayPref,
} from "../src/settings/overlayBubblePref";
import { Divider, Row, Section } from "../src/settings/SettingsRows";
import { resetHints } from "../src/settings/hintsSeen";
import { setWeekSuggestions, useWeekSuggestions } from "../src/settings/weekSuggestionsPref";
import { type Toast, WorkoutToast } from "../src/components/workout/WorkoutToast";
import { ClockSheet } from "../src/components/ui/ClockSheet";
import { Sheet } from "../src/components/ui/Sheet";
import { LevelOptions } from "../src/components/onboarding/LevelOptions";
import { PlaceSheet } from "../src/components/onboarding/PlaceSheet";
import { levelText, placeText, setLevel, useLevel, usePlace } from "../src/settings/profile";
import { RealChip } from "../src/components/ui/RealChip";
import { markRestoredFromServer } from "../src/sync/upload";
import { startRestTimer } from "../src/workout/restTimerStore";
import { loadBreakSec, saveBreakSec } from "../src/workout/warmupTimer/store";
import { syncUnfinishedReminder } from "../src/workout/unfinishedReminder";

const CLOCK_TITLES = {
  digest: "Daily summary",
  weighIn: "Morning weigh-in",
  lightOffer: "Light version offer",
  nextWorkout: "Next workout",
} as const;

export default function SettingsScreen() {
  const { setPresets, reloadEvents } = useEvent();
  const [settings, setSettings] = useState<NotificationSettings>(getNotificationSettings);
  const [permissionBlocked, setPermissionBlocked] = useState(false);
  /** Which notification's time the clock sheet sets */
  const [picking, setPicking] = useState<
    "digest" | "weighIn" | "lightOffer" | "nextWorkout" | null
  >(null);
  const togglePicking = (which: "digest" | "weighIn" | "lightOffer" | "nextWorkout") =>
    setPicking(open => (open === which ? null : which));
  const [busy, setBusy] = useState<"backup" | "import" | null>(null);
  const [askBackup, setAskBackup] = useState(false);
  /** A message in the app's own sheet, closed with OK */
  const [notice, setNotice] = useState<{ title: string; body: string } | null>(null);
  const [askReplace, setAskReplace] = useState<{
    backup: Backup;
    source: "file" | "server";
  } | null>(null);
  const [breakSec, setBreakSec] = useState(loadBreakSec);
  const [toast, setToast] = useState<Toast | null>(null);
  const toastId = useRef(0);
  const changeBreak = (sec: number) => {
    saveBreakSec(sec);
    setBreakSec(loadBreakSec());
  };
  const overlayPref = useOverlayPref();
  const weekSuggestions = useWeekSuggestions();
  const overlayAllowed = useOverlayAllowed();
  const level = useLevel();
  const place = usePlace();
  /** The Training section's level or place sheet */
  const [profileSheet, setProfileSheet] = useState<"level" | "place" | null>(null);

  const toggleOverlay = (on: boolean) => {
    setOverlayPref(on ? "on" : "off");
    // Android's own page has the switch that actually allows it
    if (on && !canDrawOverlays()) openOverlaySettings();
  };

  useEffect(() => {
    Notifications.getPermissionsAsync().then(({ granted, canAskAgain }) =>
      setPermissionBlocked(!granted && !canAskAgain)
    );
  }, []);

  const updateSettings = (changes: Partial<NotificationSettings>) => {
    const next = { ...settings, ...changes };
    setSettings(next);
    saveNotificationSettings(next);
    rescheduleDailyDigest();
    rescheduleBodyLogReminders();
    rescheduleLightOffers();
    rescheduleWeighInReminders();
    rescheduleNextWorkoutNudge();
  };

  /** Turning a notification on asks for permission when it isn't there yet */
  const askPermission = async () => {
    const granted = await askNotifications();
    setPermissionBlocked(!granted);
    return granted;
  };

  const toggleWeighIn = async (weighIn: boolean) => {
    updateSettings({ weighIn });
    if (weighIn && (await askPermission())) rescheduleWeighInReminders();
  };

  const toggleNextWorkout = async (nextWorkout: boolean) => {
    updateSettings({ nextWorkout });
    if (nextWorkout && (await askPermission())) rescheduleNextWorkoutNudge();
  };

  const toggleLightOffer = async (lightOffer: boolean) => {
    updateSettings({ lightOffer });
    if (!lightOffer) return;
    const granted = await askNotifications();
    setPermissionBlocked(!granted);
    if (granted) rescheduleLightOffers();
  };

  const toggleEnabled = async (enabled: boolean) => {
    updateSettings({ enabled });
    if (!enabled) return;

    const granted = await askNotifications();
    setPermissionBlocked(!granted);
    if (granted) {
      rescheduleDailyDigest();
      rescheduleBodyLogReminders();
      syncUnfinishedReminder();
    }
  };

  const asDate = (t: DigestTime) => set(new Date(), { hours: t.hour, minutes: t.minute });
  const time = asDate(settings);
  const pickedTime =
    picking === "weighIn"
      ? settings.weighInTime
      : picking === "lightOffer"
        ? settings.lightOfferTime
        : picking === "nextWorkout"
          ? settings.nextWorkoutTime
          : settings;
  const setPickedTime = (t: DigestTime) =>
    updateSettings(
      picking === "weighIn"
        ? { weighInTime: t }
        : picking === "lightOffer"
          ? { lightOfferTime: t }
          : picking === "nextWorkout"
            ? { nextWorkoutTime: t }
            : { hour: t.hour, minute: t.minute }
    );

  const onSave = async () => {
    setBusy("backup");
    try {
      const saved = await saveBackupToFolder();
      if (saved) {
        setNotice({
          title: "Backup saved",
          body: `${saved.name}\n\n${saved.events} trainings and ${saved.presets} presets.`,
        });
      }
    } catch (error) {
      Alert.alert("Saving failed", String(error));
    } finally {
      setBusy(null);
    }
  };

  const onShare = async () => {
    setBusy("backup");
    try {
      await shareBackup();
    } catch (error) {
      Alert.alert("Sharing failed", String(error));
    } finally {
      setBusy(null);
    }
  };

  // iOS's share sheet has "Save to Files"; Android's has no folder target, so it asks first
  const onBackup = () => (Platform.OS === "android" ? setAskBackup(true) : onShare());

  const replaceWith = async (backup: Backup, source: "file" | "server") => {
    setBusy("import");
    try {
      await restoreBackup(backup);
      setPresets(await loadPresets());
      reloadEvents();
      if (source === "file") {
        onDataChanged();
      } else {
        rescheduleDailyDigest();
        // Not awaited: it queues behind any in-flight upload, which can be slow on a bad network
        markRestoredFromServer().catch(error => console.warn("Failed to mark restore", error));
      }
      setNotice({
        title: "Backup imported",
        body: `${backup.events.length} trainings and ${backup.presets.length} presets restored.`,
      });
    } catch (error) {
      Alert.alert("Import failed", `Nothing was changed.\n\n${String(error)}`);
    } finally {
      setBusy(null);
    }
  };

  const confirmReplace = (backup: Backup, source: "file" | "server") =>
    setAskReplace({ backup, source });

  const replaceText = (backup: Backup) => {
    const exported = backup.exportedAt ? ` from ${format(backup.exportedAt, "d MMM yyyy")}` : "";
    return `This backup${exported} has ${backup.events.length} trainings and ${backup.presets.length} presets. Everything currently in the app will be replaced.`;
  };

  const onImport = async () => {
    let backup;
    try {
      backup = await pickBackup();
    } catch (error) {
      setNotice({
        title: "Can't import this file",
        body: error instanceof BackupError ? error.message : String(error),
      });
      return;
    }
    if (!backup) return;

    confirmReplace(backup, "file");
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScreenHeader title="Settings" />

      <ScrollView contentContainerClassName="gap-7 px-5 pt-4 pb-10">
        <AccountSection onRestore={confirmReplace} />

        <Section title="Notifications">
          <Row
            icon="bell"
            title="Daily summary"
            subtitle="Lists the day's trainings"
            right={
              <Switch
                value={settings.enabled}
                onValueChange={toggleEnabled}
                trackColor={{ true: "#0A84FF", false: "#48484a" }}
                thumbColor="#FFFFFF"
              />
            }
          />
          {settings.enabled && (
            <TimeRow value={format(time, "HH:mm")} onPress={() => togglePicking("digest")} />
          )}
          <Divider />
          <Row
            icon="scale"
            title="Morning weigh-in"
            subtitle="Before eating"
            right={
              <Switch
                value={settings.weighIn}
                onValueChange={toggleWeighIn}
                trackColor={{ true: "#0A84FF", false: "#48484a" }}
                thumbColor="#FFFFFF"
              />
            }
          />
          {settings.weighIn && (
            <>
              <TimeRow
                value={format(asDate(settings.weighInTime), "HH:mm")}
                onPress={() => togglePicking("weighIn")}
              />
              <WeekdayChips
                days={settings.weighInDays}
                onToggle={day =>
                  updateSettings({ weighInDays: toggleWeighInDay(settings.weighInDays, day) })
                }
              />
            </>
          )}
          <Divider />
          <Row
            icon="battery"
            title="Light version offers"
            subtitle="A shorter version when a planned workout hasn't started, and ideas on travel or busy days"
            right={
              <Switch
                value={settings.lightOffer}
                onValueChange={toggleLightOffer}
                trackColor={{ true: "#0A84FF", false: "#48484a" }}
                thumbColor="#FFFFFF"
              />
            }
          />
          {settings.lightOffer && (
            <TimeRow
              value={
                settings.lightOfferTime ? format(asDate(settings.lightOfferTime), "HH:mm") : "Auto"
              }
              subtitle={
                settings.lightOfferTime
                  ? "Never before the workout's own start + 2 h"
                  : "Usual start + 2 h, else 19:00"
              }
              onPress={() => togglePicking("lightOffer")}
            />
          )}
          <Divider />
          <Row
            icon="barbell"
            title="Next workout"
            subtitle="On a day with nothing planned, when a muscle group is behind"
            right={
              <Switch
                value={settings.nextWorkout}
                onValueChange={toggleNextWorkout}
                trackColor={{ true: "#0A84FF", false: "#48484a" }}
                thumbColor="#FFFFFF"
              />
            }
          />
          {settings.nextWorkout && (
            <TimeRow
              value={format(asDate(settings.nextWorkoutTime), "HH:mm")}
              onPress={() => togglePicking("nextWorkout")}
            />
          )}
          <Divider />
          <Row
            icon="send"
            title="Send a test"
            subtitle="Arrives in a few seconds"
            disabled={!settings.enabled}
            onPress={() => sendTestNotification()}
          />
        </Section>

        {picking && (
          <ClockSheet
            title={CLOCK_TITLES[picking]}
            value={pickedTime ?? FALLBACK_OFFER}
            onClose={() => setPicking(null)}
            onSave={t => {
              setPickedTime(t);
              setPicking(null);
            }}
          >
            {picking === "lightOffer" && (
              // Auto follows the workout's usual start, so it has no time of its own to pick
              <RealButton
                variant="outline"
                title={settings.lightOfferTime ? "Use Auto instead" : "Auto is on"}
                disabled={!settings.lightOfferTime}
                onPress={() => {
                  updateSettings({ lightOfferTime: null });
                  setPicking(null);
                }}
              />
            )}
          </ClockSheet>
        )}

        {permissionBlocked &&
          (settings.enabled || settings.lightOffer || settings.weighIn || settings.nextWorkout) && (
            <Pressable
              onPress={() => Linking.openSettings()}
              className="flex-row items-center gap-3 p-4 rounded-[18px] bg-[#3a2a12]"
              style={cardLift}
            >
              <Icon name="warning" size={20} color="#eab308" />
              <P className="flex-1 text-[15px]">
                Notifications are turned off for Impulse. Tap to open system settings.
              </P>
            </Pressable>
          )}

        <Section title="Training">
          <Row
            icon="stats"
            title="Your level"
            subtitle={levelText(level)}
            onPress={() => setProfileSheet("level")}
          />
          <Divider />
          <Row
            icon="marker"
            title="Where you train"
            subtitle={placeText(place)}
            onPress={() => setProfileSheet("place")}
          />
          <Divider />
          <Row
            icon="commit"
            title="Equipment"
            subtitle="Your bands"
            onPress={() => router.push("/equipment")}
          />
          <Divider />
          <Row
            icon="timer"
            title="Warm-up break"
            subtitle="Rest between warm-up steps"
            right={
              <View className="flex-row items-center gap-2">
                <RealButton
                  variant="neutral"
                  size="pillSm"
                  icon="remove"
                  accessibilityLabel="Shorter break"
                  disabled={breakSec <= 0}
                  onPress={() => changeBreak(breakSec - 5)}
                />
                <P
                  className="min-w-[40px] text-center text-[17px] text-primary"
                  fontFamily="Rubik-Medium"
                  style={{ fontVariant: ["tabular-nums"] }}
                  accessibilityLabel={`Break ${breakSec} seconds`}
                >
                  {`${breakSec} s`}
                </P>
                <RealButton
                  variant="neutral"
                  size="pillSm"
                  icon="add"
                  accessibilityLabel="Longer break"
                  disabled={breakSec >= 60}
                  onPress={() => changeBreak(breakSec + 5)}
                />
              </View>
            }
          />
          {hasOverlayBubble && (
            <>
              <Divider />
              <Row
                icon="bubble"
                title="Workout bubble over other apps"
                subtitle="Clock and rest countdown while you use other apps"
                right={
                  <Switch
                    value={overlayPref === "on" && overlayAllowed}
                    onValueChange={toggleOverlay}
                    trackColor={{ true: "#0A84FF", false: "#48484a" }}
                    thumbColor="#FFFFFF"
                  />
                }
              />
            </>
          )}
          <Divider />
          <Row
            icon="calendar"
            title="Week plan suggestions"
            subtitle="Draft next week from your usual days, from Friday"
            right={
              <Switch
                value={weekSuggestions}
                onValueChange={setWeekSuggestions}
                trackColor={{ true: "#0A84FF", false: "#48484a" }}
                thumbColor="#FFFFFF"
              />
            }
          />
          <Divider />
          <Row
            icon="refresh"
            title="Reset hints"
            subtitle="Show tips again"
            onPress={() => {
              resetHints();
              setToast({
                id: toastId.current++,
                title: "Hints will show again",
                detail: "Each one comes back the next time it fits",
              });
            }}
          />
        </Section>

        <Section title="Data">
          <Row
            icon="save"
            title="Back up"
            subtitle={
              Platform.OS === "android"
                ? "Save to a folder or share it"
                : "Save to Files, Drive or another app"
            }
            busy={busy === "backup"}
            disabled={busy != null && busy !== "backup"}
            onPress={onBackup}
          />
          <Divider />
          <Row
            icon="download"
            title="Import backup"
            subtitle="Replace everything with a backup file"
            busy={busy === "import"}
            disabled={busy != null && busy !== "import"}
            onPress={onImport}
          />
        </Section>

        {/* Dev builds only (Metro); release builds never show it */}
        {__DEV__ && (
          <Section title="Dev">
            <Row
              icon="timer"
              title="Test rest countdown"
              subtitle="10 s rest. Lock the phone to test the notification"
              onPress={() => startRestTimer(10, "dev-test", "Test rest")}
            />
          </Section>
        )}
      </ScrollView>
      {askReplace && (
        <AskSheet
          title="Replace all data?"
          body={replaceText(askReplace.backup)}
          onCancel={() => setAskReplace(null)}
        >
          <RealButton
            variant="danger"
            icon="refresh"
            title="Replace"
            onPress={() => {
              setAskReplace(null);
              replaceWith(askReplace.backup, askReplace.source);
            }}
          />
        </AskSheet>
      )}
      {askBackup && (
        <AskSheet
          title="Back up"
          body="Where should the backup go?"
          onCancel={() => setAskBackup(false)}
        >
          <RealButton
            variant="neutral"
            icon="folder"
            title="Save to a folder"
            onPress={() => {
              setAskBackup(false);
              onSave();
            }}
          />
          <RealButton
            variant="neutral"
            icon="share"
            title="Share…"
            onPress={() => {
              setAskBackup(false);
              onShare();
            }}
          />
        </AskSheet>
      )}
      {notice && (
        <AskSheet title={notice.title} body={notice.body} onCancel={() => setNotice(null)}>
          <RealButton variant="neutral" title="OK" onPress={() => setNotice(null)} />
        </AskSheet>
      )}
      {toast && (
        <WorkoutToast
          key={toast.id}
          toast={toast}
          onDone={() => setToast(t => (t?.id === toast.id ? null : t))}
        />
      )}
      {profileSheet === "level" && (
        <Sheet visible onClose={() => setProfileSheet(null)}>
          <P className="text-xl" fontFamily="Rubik-SemiBold">
            Your level
          </P>
          <LevelOptions
            value={level}
            onPick={l => {
              setLevel(l);
              setProfileSheet(null);
            }}
          />
        </Sheet>
      )}
      {profileSheet === "place" && (
        <PlaceSheet place={place} onClose={() => setProfileSheet(null)} />
      )}
    </SafeAreaView>
  );
}

/** Monday first, as getDay numbers */
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** The weekdays a reminder comes on, Mon–Sun, under its time (toggleWeighInDay keeps one on) */
const WeekdayChips = ({ days, onToggle }: { days: number[]; onToggle: (day: number) => void }) => (
  <View className="flex-row gap-1.5 px-4 pt-1 pb-4">
    {WEEK.map(day => {
      const on = days.includes(day);
      return (
        <RealChip
          key={day}
          fill
          label={DAY_NAMES[day][0]}
          accessibilityLabel={`${DAY_NAMES[day]}, ${on ? "on" : "off"}`}
          selected={on}
          onPress={() => onToggle(day)}
        />
      );
    })}
  </View>
);

/** A notification's time, under its switch; tapping opens the picker below the section */
const TimeRow = ({
  value,
  subtitle,
  onPress,
}: {
  value: string;
  subtitle?: string;
  onPress: () => void;
}) => (
  <Row
    icon="clock"
    title="Time"
    subtitle={subtitle}
    onPress={onPress}
    right={
      <P className="text-[17px] text-primary" fontFamily="Rubik-Medium">
        {value}
      </P>
    }
  />
);
