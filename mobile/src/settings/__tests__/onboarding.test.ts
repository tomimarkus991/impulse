import { describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));

import { isOnboardingDone, markOnboardingDone } from "../onboarding";

describe("onboarding flag", () => {
  it("is not done on a fresh install, and done once marked", () => {
    expect(isOnboardingDone()).toBe(false);
    markOnboardingDone();
    expect(isOnboardingDone()).toBe(true);
  });
});
