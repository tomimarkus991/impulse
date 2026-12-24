import { useRef, useState } from "react";
import { getSession } from "../api/session";
import type { SelectPreset } from "../db/types";
import { sendPreset } from "./sendPreset";
import { sendFailure } from "./sendText";

type Failure = { title: string; detail: string; retry: () => void };

/**
 * The preset screen's Send: signed out it asks to sign in, signed in it makes the link and opens
 * the share sheet, and a failure goes to `onFail` with a retry.
 */
export const useSendPreset = (onFail: (failure: Failure) => void) => {
  const [askSignIn, setAskSignIn] = useState(false);
  // One send at a time: a second tap while the link is being made does nothing
  const sending = useRef(false);

  const send = async (preset: SelectPreset) => {
    if (sending.current) return;
    if (!getSession()) return setAskSignIn(true);
    sending.current = true;
    try {
      await sendPreset(preset);
    } catch (error) {
      onFail({ ...sendFailure(error, preset.title), retry: () => send(preset) });
    } finally {
      sending.current = false;
    }
  };

  return { send, askSignIn, closeAskSignIn: () => setAskSignIn(false) };
};
