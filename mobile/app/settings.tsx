import { Icon } from "../src/components/ui/Icon";
import DateTimePicker from "@react-native-community/datetimepicker";
import { format, set } from "date-fns";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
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
  setupNotifications,
} from "../src/notifications/dailyDigest";
import { rescheduleBodyLogReminders } from "../src/notifications/bodyLogNotifications";
import { rescheduleLightOffers } from "../src/notifications/lightOfferNotifications";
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
import { markRestoredFromServer } from "../src/sync/upload";
import { startRestTimer } from "../src/workout/restTimerStore";
import { loadBreakSec, saveBreakSec } from "../src/workout/warmupTimer/store";
import { syncUnfinishedReminder } from "../src/workout/unfinishedReminder";

export default function SettingsScreen() {
  const { setPresets, reloadEvents } = useEvent();
  const [settings, setSettings] = useState<NotificationSettings>(getNotificationSettings);
  const [permissionBlocked, setPermissionBlocked] = useState(false);
  const [isPickingTime, setIsPickingTime] = useState(false);
  const [busy, setBusy] = useState<"backup" | "import" | null>(null);
  const [askBackup, setAskBackup] = useState(false);
  /** A message in the app's own sheet, closed with OK */
  const [notice, setNotice] = useState<{ title: string; body: string } | null>(null);
  const [askReplace, setAskReplace] = useState<{
    backup: Backup;
    source: "file" | "server";
  } | null>(null);
  const [breakSec, setBreakSec] = useState(loadBreakSec);
  const changeBreak = (sec: number) => {
    saveBreakSec(sec);
    setBreakSec(loadBreakSec());
  };
  const overlayPref = useOverlayPref();
  const overlayAllowed = useOverlayAllowed();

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
  };

  const toggleLightOffer = async (lightOffer: boolean) => {
    updateSettings({ lightOffer });
    if (!lightOffer) return;
    const granted = await setupNotifications();
    setPermissionBlocked(!granted);
    if (granted) rescheduleLightOffers();
  };

  const toggleEnabled = async (enabled: boolean) => {
    updateSettings({ enabled });
    if (!enabled) return;

    const granted = await setupNotifications();
    setPermissionBlocked(!granted);
    if (granted) {
      rescheduleDailyDigest();
      rescheduleBodyLogReminders();
      syncUnfinishedReminder();
    }
  };

  const time = set(new Date(), { hours: settings.hour, minutes: settings.minute });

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
          <Divider />
          <Row
            icon="clock"
            title="Time"
            disabled={!settings.enabled}
            onPress={() => setIsPickingTime(open => !open)}
            right={
              <P className="text-[17px] text-primary" fontFamily="Rubik-Medium">
                {format(time, "HH:mm")}
              </P>
            }
          />
          <Divider />
          <Row
            icon="battery"
            title="Light version offers"
            subtitle="When a planned workout hasn't started by your usual time + 2 h"
            right={
              <Switch
                value={settings.lightOffer}
                onValueChange={toggleLightOffer}
                trackColor={{ true: "#0A84FF", false: "#48484a" }}
                thumbColor="#FFFFFF"
              />
            }
          />
          <Divider />
          <Row
            icon="send"
            title="Send a test"
            subtitle="Arrives in a few seconds"
            disabled={!settings.enabled}
            onPress={() => sendTestNotification()}
          />
        </Section>

        {isPickingTime && (
          <DateTimePicker
            value={time}
            mode="time"
            is24Hour
            display={Platform.OS === "ios" ? "spinner" : "default"}
            themeVariant="dark"
            onChange={(event, date) => {
              if (Platform.OS === "android") setIsPickingTime(false);
              if (event.type === "set" && date) {
                updateSettings({ hour: date.getHours(), minute: date.getMinutes() });
              }
            }}
          />
        )}

        {permissionBlocked && (settings.enabled || settings.lightOffer) && (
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
            icon="barbell"
            title="Exercises"
            subtitle="Your exercise library"
            onPress={() => router.push("/exercises")}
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
    </SafeAreaView>
  );
}
