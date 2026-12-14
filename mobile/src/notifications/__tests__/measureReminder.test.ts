process.env.TZ = "Europe/Tallinn";

import { beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));
jest.mock("expo-notifications", () => ({
  SchedulableTriggerInputTypes: { DATE: "date" },
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(async () => {}),
}));

import * as Notifications from "expo-notifications";
import { Storage } from "../../test/kvStoreMock";
import {
  MEASURE_CHANNEL_ID,
  MEASURE_TYPE,
  nextMeasureTime,
  scheduleMeasureReminder,
} from "../measureReminder";

const N = Notifications as unknown as Record<string, jest.Mock<(...a: unknown[]) => unknown>>;
const local = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min);

describe("nextMeasureTime", () => {
  it("is 08:00 local the next day", () => {
    expect(nextMeasureTime(local(2026, 12, 14, 19, 45))).toEqual(local(2026, 12, 15, 8));
  });

  it("is the next day also just after midnight", () => {
    expect(nextMeasureTime(local(2026, 12, 14, 0, 30))).toEqual(local(2026, 12, 15, 8));
  });
});

describe("scheduleMeasureReminder", () => {
  beforeEach(() => {
    Storage.clearSync();
    jest.clearAllMocks();
    N.scheduleNotificationAsync.mockImplementation(async () => "new-id");
  });

  it("replaces the earlier reminder and stores the new id", async () => {
    N.getPermissionsAsync.mockImplementation(async () => ({ granted: true, canAskAgain: true }));
    Storage.setItemSync("measure.reminderId", "old-id");

    expect(await scheduleMeasureReminder()).toBe("scheduled");

    expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith("old-id");
    const request = N.scheduleNotificationAsync.mock.calls[0][0] as {
      content: { data: unknown };
      trigger: { channelId: string };
    };
    expect(MEASURE_TYPE).toBe("measure");
    expect(MEASURE_CHANNEL_ID).toBe("reminders");
    expect(request.content.data).toEqual({ type: "measure" });
    expect(request.trigger.channelId).toBe("reminders");
    expect(Storage.getItemSync("measure.reminderId")).toBe("new-id");
  });

  it("asks once and gives up when permission stays denied", async () => {
    N.getPermissionsAsync.mockImplementation(async () => ({ granted: false, canAskAgain: true }));
    N.requestPermissionsAsync.mockImplementation(async () => ({ granted: false }));

    expect(await scheduleMeasureReminder()).toBe("denied");

    expect(N.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it("schedules once the one request is granted", async () => {
    N.getPermissionsAsync.mockImplementation(async () => ({ granted: false, canAskAgain: true }));
    N.requestPermissionsAsync.mockImplementation(async () => ({ granted: true }));

    expect(await scheduleMeasureReminder()).toBe("scheduled");
  });
});
