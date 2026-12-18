import type { BadgeState } from "./types";

/** "55 / 100", "+12.5 / +20 kg", "2 / 4 wk": the done count, the target and the unit. */
const COUNT = /^\+?(\d+(?:\.\d+)?) \/ \+?(\d+(?:\.\d+)?)(?: (.+))?$/;

/** A badge not unlocked yet, with some progress made: its card shows the faded art. */
export const isStarted = (s: BadgeState) => s.unlockedAt == null && s.progress > 0;

/** What a started card says is left: "45 to go", "7.5 kg to go", "2 steps to go". */
export const toGo = (s: BadgeState): string => {
  const ladder = s.badge.ladder;
  // A skill step's label names the last step done; its progress counts the steps
  if (ladder && !COUNT.test(s.label)) {
    const left = ladder.step - Math.round(s.progress * ladder.step);
    return `${left} ${left === 1 ? "step" : "steps"} to go`;
  }
  const m = COUNT.exec(s.label);
  if (!m) return s.label;
  const left = Math.round((Number(m[2]) - Number(m[1])) * 100) / 100;
  return m[3] ? `${left} ${m[3]} to go` : `${left} to go`;
};
