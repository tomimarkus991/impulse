import React from "react";
import { View } from "react-native";
import type { Metric } from "../../workout/progress/chart";
import { CHANGE_COLOR, type ChangeTone } from "../../workout/progress/weeklyBars";
import { P } from "../P";

/** A set not logged yet */
export const OPEN_GREY = "#6b6b6e";
const MUTED = "#a1a1a6";

/** The unit after a session's change; counts read bare ("+2"), as the metric chip names them */
export const CHANGE_UNIT: Record<Metric, string> = {
  setting: "",
  strength: " kg",
  load: " kg",
  reps: "",
  total: "",
  time: " s",
  band: "",
  volume: "",
};

const round = (n: number) => Math.round(n * 10) / 10;

/** Today's value for the metric: "41", "52 kg", "30 s", "8 kg help" */
export const metricValueText = (metric: Metric, v: number) => {
  if (metric === "strength" || metric === "load") return `${round(v)} kg`;
  if (metric === "time") return `${round(v)} s`;
  // Band values are the negative help, a lower-is-harder setting its negative rank
  if (metric === "band") return `${round(Math.abs(v))} kg help`;
  return `${round(Math.abs(v))}`;
};

const NUMBER_GREY = "#636366";

/** A session's sets, one per line, each after its small grey number; "—" for none */
export const SetList = ({
  lines,
  color,
}: {
  lines: string[];
  color: (i: number) => string | undefined;
}) =>
  lines.length ? (
    <View className="flex-1 gap-0.5">
      {lines.map((t, i) => (
        <View key={i} className="flex-row items-baseline gap-1.5">
          <P className="text-[11px] w-[14px] text-right" style={{ color: NUMBER_GREY }}>
            {i + 1}
          </P>
          <P className="flex-1 text-[14px]" style={{ color: color(i) }}>
            {t}
          </P>
        </View>
      ))}
    </View>
  ) : (
    <P className="flex-1 text-[14px]" style={{ color: color(0) }}>
      —
    </P>
  );

/** "≈ 41 +3": today's value, with ≈ while sets are still open, and its change on last time */
export const TodayValue = ({
  text,
  estimating,
  change,
}: {
  text: string;
  estimating: boolean;
  change: { text: string; tone: ChangeTone } | null;
}) => (
  <P className="text-[13px]" style={{ color: "#e5e5e7" }}>
    {estimating && <P style={{ color: MUTED }}>≈ </P>}
    {text}
    {change && (
      <P fontFamily="Rubik-SemiBold" style={{ color: CHANGE_COLOR[change.tone] }}>
        {` ${change.text}`}
      </P>
    )}
  </P>
);
