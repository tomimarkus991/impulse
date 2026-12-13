import type { StepPart } from "../../workout/warmupTimer/clock";
import type { Step } from "../../workout/warmupTimer/queue";

/** Seconds as m:ss ("7:40"); `formatClock` takes milliseconds, so it isn't used here */
export const clockText = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** A per-side step's side colours: left in warm-up orange, right in the app's blue */
export const RIGHT_BLUE = "#0A84FF";

/** The side label for the running part of a step, or "Both sides" for one coming up */
export const sideText = (step: Step, part?: StepPart | null) =>
  part === "left"
    ? "Left side"
    : part === "right"
      ? "Right side"
      : part === "switch"
        ? "Switch sides"
        : !part && step.perSide
          ? "Both sides"
          : null;
