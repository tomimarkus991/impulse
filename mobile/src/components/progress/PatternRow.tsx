import React from "react";
import { View } from "react-native";
import type { Pattern } from "../../db/types";
import { PATTERN_LABEL } from "../../workout/labels";
import type { Mode, WeekTarget } from "../../workout/progress/patternModes";
import { statusWord, targetStatus } from "../../workout/progress/weeklyGuide";
import type { PatternRow as Row } from "../../workout/progress/weeklyVolume";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { ModeTag } from "./SuggestionCard";

const patternName = (p: string) =>
  PATTERN_LABEL[p as Pattern] ?? p.charAt(0).toUpperCase() + p.slice(1).replace(/_/g, " ");

// The compact row's shorter names, so the bar keeps its room; "Straight arm" has no short form and
// takes two lines
const SHORT_LABEL: Partial<Record<Pattern, string>> = {
  vertical_pull: "Vert. pull",
  horizontal_pull: "Horiz. pull",
  vertical_push: "Vert. push",
  horizontal_push: "Horiz. push",
  straight_arm: "Straight\narm",
  wrist_forearm: "Wrist",
};

const OK = "#30D158";
const OFF = "#FF9F0A";

/** The range band behind the bar; maintain's floor reads from the word, not a second colour */
export const BAND = { fill: "#30D1582E", border: "#30D15899" };

/** The planned tail: the done bar's blue, lighter, with a dashed edge */
export const PLANNED = { fill: "#0A84FF55", border: "#0A84FFCC" };

const num = (n: number) => (Number.isInteger(n) ? `${n}` : n.toFixed(1));

/**
 * One pattern's line on the week card: its name and mode tag, the bar with the range band behind
 * it and a tick at the 4-week average, the week's sets, and a word for where they sit ("3 short",
 * "in range"). `planned` sets still to come show as a lighter tail after the done bar and as
 * "done → total"; the word is about the total.
 */
export const PatternRow = ({
  row,
  target: t,
  mode,
  planned = 0,
  wide = false,
  scale,
  compact = false,
}: {
  row: Row;
  target: WeekTarget | null;
  mode: Mode | undefined;
  planned?: number;
  /** Room for "done → total" on every row once any row has one, so the bars keep one scale */
  wide?: boolean;
  scale: number;
  /** The week card's short form: a short name, no tag, and the total with ✓ or how far off */
  compact?: boolean;
}) => {
  const total = row.thisWeek + planned;
  const word = statusWord(total, t, mode);
  const bandEnd = t ? (t.max ?? scale) : 0;
  const status = targetStatus(total, t, mode);
  return (
    <View className="flex-row items-center gap-2">
      {compact ? (
        <P className="w-[78px] text-[14px] leading-[17px] text-[#c7c7cc]" numberOfLines={2}>
          {SHORT_LABEL[row.pattern as Pattern] ?? patternName(row.pattern)}
        </P>
      ) : (
        // The tag goes under the name: beside it, the 112px column cut the name to "Horizo…"
        <View className="w-[112px] items-start gap-0.5">
          <P className="text-[14px] text-[#c7c7cc]" numberOfLines={1}>
            {patternName(row.pattern)}
          </P>
          <ModeTag mode={mode} />
        </View>
      )}
      <View className="flex-1 h-2.5 rounded-full bg-[#3a3a39]">
        {t && (
          // The suggested range, behind the bar
          <View
            className="absolute"
            style={{
              top: -4,
              bottom: -4,
              left: `${(t.min / scale) * 100}%`,
              width: `${((bandEnd - t.min) / scale) * 100}%`,
              backgroundColor: BAND.fill,
              borderLeftWidth: 1,
              borderRightWidth: t.max == null ? 0 : 1,
              borderStyle: "dashed",
              borderColor: BAND.border,
            }}
          />
        )}
        {planned > 0 && (
          // Drawn under the done bar, from 0, so its round start hides behind it
          <View
            className="absolute top-0 bottom-0 left-0 rounded-full"
            style={{
              width: `${(total / scale) * 100}%`,
              backgroundColor: PLANNED.fill,
              borderWidth: 1,
              borderStyle: "dashed",
              borderColor: PLANNED.border,
            }}
          />
        )}
        <View
          className="absolute top-0 bottom-0 left-0 rounded-full bg-[#0A84FF]"
          style={{ width: `${(row.thisWeek / scale) * 100}%` }}
        />
        <View
          className="absolute w-0.5 bg-[#E5E5E7]"
          style={{ top: -3, bottom: -3, left: `${(row.avg / scale) * 100}%`, marginLeft: -1 }}
        />
      </View>
      {compact ? (
        <View className="w-[58px] flex-row items-center justify-end gap-1">
          <P className="text-[14px] text-[#e5e5e7]" fontFamily="Rubik-Medium">
            {num(total)}
          </P>
          {status === "in" && <Icon name="check" size={12} color={OK} />}
          {t && status === "under" && (
            <P className="text-[12px]" fontFamily="Rubik-SemiBold" style={{ color: OFF }}>
              −{Math.ceil(t.min - total)}
            </P>
          )}
          {t?.max != null && status === "over" && (
            <P className="text-[12px]" fontFamily="Rubik-SemiBold" style={{ color: OFF }}>
              +{Math.ceil(total - t.max)}
            </P>
          )}
        </View>
      ) : (
        <>
          <P
            className={`${wide ? "w-[52px]" : "w-[26px]"} text-[14px] text-right text-[#e5e5e7]`}
            fontFamily="Rubik-Medium"
            numberOfLines={1}
          >
            {planned > 0 && (
              <P className="text-[12px]" style={{ color: "#8E8E93" }}>
                {num(row.thisWeek)} →{" "}
              </P>
            )}
            {num(total)}
          </P>
          <View className="w-[78px] flex-row items-center justify-end gap-0.5">
            {word?.ok && <Icon name="check" size={12} color={OK} />}
            {word && (
              <P
                className="text-[12px]"
                fontFamily="Rubik-SemiBold"
                numberOfLines={1}
                style={{ color: word.ok ? OK : OFF }}
              >
                {word.text}
              </P>
            )}
          </View>
        </>
      )}
    </View>
  );
};
