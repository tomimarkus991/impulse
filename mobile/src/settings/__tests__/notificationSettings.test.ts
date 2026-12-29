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
    expect(DEFAULT_NOTIFICATION_SETTINGS.weighInDays).toEqual([1]);
  });

  it("weighs in on Mondays when settings were saved before the weigh-in days", () => {
    Storage.setItemSync(KEY, JSON.stringify({ enabled: true, weighIn: true, hour: 9, minute: 0 }));
    expect(getNotificationSettings().weighInDays).toEqual([1]);
  });

  it("keeps the saved weigh-in days, cleaned", () => {
    const days = (weighInDays: unknown) => {
      Storage.setItemSync(KEY, JSON.stringify({ weighInDays }));
      return getNotificationSettings().weighInDays;
    };
    expect(days([4, 1])).toEqual([1, 4]);
    expect(days([1, 1, 7, -1, 2.5, "3", null, 6])).toEqual([1, 6]);
    expect(days([])).toEqual([1]);
    expect(days([9])).toEqual([1]);
    expect(days("monday")).toEqual([1]);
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
      weighInDays: [0, 3],
      lightOfferTime: { hour: 18, minute: 0 },
    });
    const s = getNotificationSettings();
    expect(s.weighIn).toBe(true);
    expect(s.weighInTime).toEqual({ hour: 6, minute: 30 });
    expect(s.weighInDays).toEqual([0, 3]);
    expect(s.lightOfferTime).toEqual({ hour: 18, minute: 0 });
  });
});
