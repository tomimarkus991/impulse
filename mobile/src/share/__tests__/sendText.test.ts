import { describe, expect, it } from "@jest/globals";
import { ApiError, NetworkError } from "../../api/client";
import { sendFailure, shareMessage } from "../sendText";

describe("shareMessage", () => {
  it("names the workout and the sender, then the link", () => {
    expect(shareMessage("Upper A", "Tomi", "https://x/s/abc")).toBe(
      "Upper A, a workout from Tomi\nhttps://x/s/abc"
    );
  });

  it("leaves the sender out when the account has no name", () => {
    expect(shareMessage("Upper A", null, "https://x/s/abc")).toBe(
      "Upper A, a workout\nhttps://x/s/abc"
    );
  });
});

describe("sendFailure", () => {
  it("says offline when the phone can't reach the server", () => {
    expect(sendFailure(new NetworkError("Network request failed"), "Upper A")).toEqual({
      title: "You're offline",
      detail: "Couldn't send Upper A",
    });
  });

  it("asks to sign in again when the server signed the phone out", () => {
    expect(sendFailure(new ApiError(401, "Unauthorized"), "Upper A")).toEqual({
      title: "Sign in again to send",
      detail: "Your sign-in ran out. Sign in under Account in Settings",
    });
  });

  it("says try later on any other failure", () => {
    expect(sendFailure(new ApiError(500, "Boom"), "Upper A")).toEqual({
      title: "Couldn't send Upper A",
      detail: "Try again later",
    });
    expect(sendFailure(new Error("?"), "Upper A").title).toBe("Couldn't send Upper A");
  });
});
