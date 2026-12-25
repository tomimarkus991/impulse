import { beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));

import { Storage } from "../../test/kvStoreMock";
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  getNotificationSettings,
  saveNotificationSettings,
} from "../notificationSettings";

const KEY = "settings.notifications";

describe("notificationSettings", () => {
  beforeEach(() => {
    Storage.clearSync();
  });

  it("defaults: weigh-in on at 08:00, light offer on Auto", () => {
    expect(getNotificationSettings()).toEqual(DEFAULT_NOTIFICATION_SETTINGS);
    expect(DEFAULT_NOTIFICATION_SETTINGS.weighInTime).toEqual({ hour: 8, minute: 0 });
    expect(DEFAULT_NOTIFICATION_SETTINGS.lightOfferTime).toBeNull();
  });

  it("settings saved before the weigh-in switch keep it with the daily summary", () => {
    Storage.setItemSync(KEY, JSON.stringify({ enabled: false, hour: 9, minute: 0 }));
    expect(getNotificationSettings().weighIn).toBe(false);
    Storage.setItemSync(KEY, JSON.stringify({ enabled: true, hour: 9, minute: 0 }));
    expect(getNotificationSettings().weighIn).toBe(true);
  });

  it("keeps its own weigh-in switch and times once saved", () => {
    saveNotificationSettings({
      ...DEFAULT_NOTIFICATION_SETTINGS,
      enabled: false,
      weighIn: true,
      weighInTime: { hour: 6, minute: 30 },
      lightOfferTime: { hour: 18, minute: 0 },
    });
    const s = getNotificationSettings();
    expect(s.weighIn).toBe(true);
    expect(s.weighInTime).toEqual({ hour: 6, minute: 30 });
    expect(s.lightOfferTime).toEqual({ hour: 18, minute: 0 });
  });
});
