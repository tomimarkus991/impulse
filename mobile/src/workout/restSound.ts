import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from "expo-audio";

/** The countdown sound's beeps land at 3, 2, 1 and 0 seconds left, so it starts this early. */
export const COUNTDOWN_LEAD_SEC = 2;

/**
 * True on the tick where the countdown should start: the seconds left just reached 3 from above.
 * A rest that was already under 2 s when it started (or a reopened app) stays quiet.
 */
export const startsCountdown = (previousLeft: number | null, left: number) =>
  previousLeft != null &&
  previousLeft > COUNTDOWN_LEAD_SEC &&
  left <= COUNTDOWN_LEAD_SEC &&
  left > 0;

let player: AudioPlayer | null = null;

/** Plays the 2-1-0 beeps over any music (ducking it), also with the ringer on silent. */
export const playRestCountdown = async () => {
  try {
    if (!player) {
      await setAudioModeAsync({
        playsInSilentMode: true,
        interruptionMode: "duckOthers",
        shouldPlayInBackground: false,
        allowsRecording: false,
      });
      player = createAudioPlayer(require("../../assets/sounds/rest_countdown.wav"));
    }
    await player.seekTo(0);
    player.play();
  } catch (error) {
    // A missing beep must never break the timer
    console.warn("Failed to play the rest countdown", error);
  }
};

/** Stops the beeps early, e.g. when the Get ready 3 · 2 · 1 is skipped. */
export const stopRestCountdown = () => {
  try {
    player?.pause();
  } catch {
    // Nothing to stop
  }
};
