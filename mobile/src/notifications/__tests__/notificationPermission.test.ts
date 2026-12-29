import { beforeEach, describe, expect, it, jest } from "@jest/globals";

// dailyDigest's own imports, cut down to what setting up and asking touch
jest.mock("../../../app/_layout", () => ({ db: {} }));
jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));
jest.mock("expo-notifications", () => ({
  AndroidImportance: { DEFAULT: 3, HIGH: 4 },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => {}),
  deleteNotificationChannelAsync: jest.fn(async () => {}),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
}));
jest.mock("../../workout/restTimerStore", () => ({
  OLD_REST_CHANNEL_IDS: [],
  REST_CHANNEL_ID: "rest",
  REST_NOTIFICATION_TYPE: "rest",
}));
jest.mock("../../workout/unfinishedReminder", () => ({ UNFINISHED_CHANNEL_ID: "unfinished" }));
jest.mock("../bodyLogNotifications", () => ({
  BODY_LOG_CHANNEL_ID: "body",
  setupBodyLogCategory: async () => {},
}));
jest.mock("../lightOfferNotifications", () => ({
  LIGHT_OFFER_CHANNEL_ID: "light",
  setupLightOfferCategory: async () => {},
}));

import * as Notifications from "expo-notifications";
import { askNotifications, setupNotifications } from "../dailyDigest";

const N = Notifications as unknown as Record<string, jest.Mock<(...a: unknown[]) => unknown>>;
const permission = (granted: boolean, canAskAgain = true) =>
  N.getPermissionsAsync.mockImplementation(async () => ({ granted, canAskAgain }));

beforeEach(() => {
  jest.clearAllMocks();
});

describe("setupNotifications", () => {
  it("never brings up the prompt, and says whether it's allowed", async () => {
    permission(false);
    expect(await setupNotifications()).toBe(false);
    permission(true);
    expect(await setupNotifications()).toBe(true);
    expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
  });
});

describe("askNotifications", () => {
  it("asks when it may, and returns the answer", async () => {
    permission(false);
    N.requestPermissionsAsync.mockImplementation(async () => ({ granted: true }));
    expect(await askNotifications()).toBe(true);
    expect(N.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  });

  it("doesn't ask again once allowed, or once the system won't show the prompt", async () => {
    permission(true);
    expect(await askNotifications()).toBe(true);
    permission(false, false);
    expect(await askNotifications()).toBe(false);
    expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
  });
});
