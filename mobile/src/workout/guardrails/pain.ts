import { format, subDays } from "date-fns";
import { AREA_LABEL, MUSCLE_LABEL } from "../labels";
import { painSpotLabel, type PainSpot } from "../setTags";
import { fromYmd, painSessions, ymd } from "./history";
import type { GuardrailInput, Warning } from "./types";

export const HIGH = 6;
export const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** "left elbow"; an unknown part (an old or renamed one) shows as stored instead of throwing */
export const spotLabel = (spot: PainSpot) => {
  // hasOwn, not `in`: a part named "toString" would find Object's method
  const known = Object.hasOwn(spot.kind === "muscle" ? MUSCLE_LABEL : AREA_LABEL, spot.part);
  return known ? painSpotLabel(spot) : spot.side ? `${spot.side} ${spot.part}` : spot.part;
};

/**
 * Per spot: the last 3 pain sessions each higher than the one before, the latest within 14
 * days; or a score of 6 or more in the last 7 days (spec 2.1).
 */
export const painWarnings = ({ pain, now }: GuardrailInput): Warning[] => {
  const today = ymd(now);
  const since = (days: number) => ymd(subDays(now, days));
  return [...painSessions(pain)].flatMap(([key, sessions]): Warning[] => {
    const spot = sessions[0].spot as PainSpot;
    const last3 = sessions.slice(-3);
    const rising =
      last3.length === 3 &&
      last3[0].score < last3[1].score &&
      last3[1].score < last3[2].score &&
      last3[2].date >= since(14);
    const recent = sessions.filter(s => s.date >= since(7) && s.date <= today);
    const high = recent.reduce((m, s) => Math.max(m, s.score), 0);
    if (!rising && high < HIGH) return [];
    const label = cap(spotLabel(spot));
    const exerciseIds = [
      ...new Set(sessions.filter(s => s.date >= since(28)).flatMap(s => s.exerciseIds)),
    ];
    const level = Math.max(sessions.at(-1)!.score, high);
    const top = recent.find(s => s.score === high);
    return [
      {
        rule: "pain",
        key: `pain:${key}`,
        severity: "red",
        subject: label,
        title: rising ? `${label} pain rising` : `${label} pain at ${high}`,
        reason: rising
          ? `${last3.map(s => s.score).join(" → ")} over your last 3 ${last3.every(s => s.workoutId) ? "workouts" : "sessions"}`
          : `Scored ${high} on ${format(fromYmd(top!.date), "d MMM")}`,
        level,
        fix: exerciseIds.length
          ? {
              kind: "skip",
              exerciseIds,
              spot: { kind: spot.kind, part: spot.part, side: spot.side },
            }
          : null,
      },
    ];
  });
};
