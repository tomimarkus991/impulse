import React from "react";
import { View } from "react-native";
import type { Section } from "../../db/types";
import { SECTION_LABEL, SECTIONS } from "../../workout/labels";
import {
  formatDuration,
  GAP_CAP_MS,
  minutes,
  SectionTimes,
  splitMinutes,
  UsualTimes,
  versusUsual,
} from "../../workout/sectionTimes";
import { format } from "date-fns";
import { formatPause, type PauseSpan } from "../../workout/pauseSummary";
import { P } from "../P";

export const SECTION_COLOR: Record<Section, string> = {
  warmup: "#FF9F0A",
  main: "#0A84FF",
  accessory: "#BF5AF2",
};
const AFTER = "#48484a";
const MUTED = "#8e8e93";
const DIM = "#a1a1a6";
/** Took clearly longer or shorter than usual */
const VS_COLOR = { up: "#FF9F0A", down: "#30D158" } as const;

const Row = ({
  color,
  label,
  ms,
  min,
  usual,
  dim,
}: {
  color: string;
  label: string;
  ms: number;
  /** Its share of the total's minutes (splitMinutes), so the rows add up to the total */
  min: number;
  usual?: number;
  dim?: boolean;
}) => {
  const vs = usual != null ? versusUsual(ms, usual) : null;
  return (
    <View
      className="flex-row items-center gap-2 py-1.5"
      style={{ borderTopWidth: 1, borderTopColor: "#353534" }}
    >
      <View className="size-2.5 rounded-[3px]" style={{ backgroundColor: color }} />
      <P className="flex-1 text-[15px]" style={{ color: dim ? DIM : "#fff" }}>
        {label}
      </P>
      <P
        className="text-[15px]"
        fontFamily="Rubik-SemiBold"
        style={{ color: dim ? DIM : "#fff", fontVariant: ["tabular-nums"] }}
      >
        {`${min} min`}
      </P>
      <P
        className="text-[12.5px] text-right"
        style={{ width: 92, color: vs ? VS_COLOR[vs] : MUTED, fontVariant: ["tabular-nums"] }}
      >
        {usual != null ? `usually ${minutes(usual)}` : ""}
      </P>
    </View>
  );
};

/**
 * How long each section took, as a split bar and rows, with the preset's usual time beside each
 * section once two earlier workouts had it. The rows are whole minutes, like "usually 66", and
 * add up to the total above them; the total is the time trained (the time tile less any gap cut
 * down to GAP_CAP_MS), so pauses are in neither.
 */
export const SectionTimesCard = ({
  times,
  usual,
  pauses = [],
  rewarmed = false,
}: {
  times: SectionTimes;
  usual: UsualTimes | null;
  /** The long pauses, listed under the sections */
  pauses?: PauseSpan[];
  /** A re-warm was done after the last pause */
  rewarmed?: boolean;
}) => {
  const parts = [
    ...SECTIONS.flatMap(s =>
      times.sections[s] != null ? [{ key: s, ms: times.sections[s]!, color: SECTION_COLOR[s] }] : []
    ),
    { key: "after", ms: times.afterMs, color: AFTER },
  ].filter(p => p.ms > 0);
  // Each section's and the after-time's minutes, split so they add up to the total
  const keys = [...SECTIONS.filter(s => times.sections[s] != null), "after"];
  const split = splitMinutes(
    keys.map(k => (k === "after" ? times.afterMs : times.sections[k as Section]!))
  );
  const minOf = (k: string) => split[keys.indexOf(k)];
  return (
    <View className="gap-1 p-3.5 rounded-[18px]" style={{ backgroundColor: "#2c2c2b" }}>
      <P
        className="text-[26px] leading-[32px] text-white"
        fontFamily="Rubik-Bold"
        style={{ fontVariant: ["tabular-nums"] }}
      >
        {formatDuration(times.totalMs)}
      </P>
      <View className="flex-row h-3.5 mt-1 mb-2 overflow-hidden rounded-[7px]" style={{ gap: 2 }}>
        {parts.map(p => (
          <View key={p.key} style={{ flex: p.ms, backgroundColor: p.color }} />
        ))}
      </View>
      {SECTIONS.map(s =>
        times.sections[s] != null ? (
          <Row
            key={s}
            color={SECTION_COLOR[s]}
            label={SECTION_LABEL[s]}
            ms={times.sections[s]!}
            min={minOf(s)}
            usual={usual?.sections[s]}
          />
        ) : null
      )}
      {times.afterMs > 0 && (
        <Row color={AFTER} label="After the last set" ms={times.afterMs} min={minOf("after")} dim />
      )}
      {pauses.length > 0 && (
        <View className="mt-2 gap-1">
          <P
            className="text-[12px] uppercase tracking-wider text-[#8e8e93]"
            fontFamily="Rubik-Bold"
          >
            Pauses
          </P>
          {pauses.map((p, i) => (
            <View
              key={p.start}
              className="flex-row items-center gap-2 py-1.5"
              style={{ borderTopWidth: 1, borderTopColor: "#353534" }}
            >
              <View className="size-2.5 rounded-[3px]" style={{ backgroundColor: "#3a3a39" }} />
              <P className="flex-1 text-[15px]" style={{ color: DIM }} numberOfLines={1}>
                {`${formatPause(p.ms)} · ${format(new Date(p.start), "HH:mm")} – ${format(new Date(p.end), "HH:mm")}`}
              </P>
              {rewarmed && i === pauses.length - 1 && (
                <P className="text-[13px]" fontFamily="Rubik-SemiBold" style={{ color: "#0A84FF" }}>
                  ↺ re-warmed
                </P>
              )}
            </View>
          ))}
        </View>
      )}
      {times.capped && (
        <P className="mt-1 text-[12px] text-[#8e8e93]">
          {`Gaps over ${minutes(GAP_CAP_MS)} min without a pause count as ${minutes(GAP_CAP_MS)} min.`}
        </P>
      )}
    </View>
  );
};
