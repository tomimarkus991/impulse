import { Icon } from "../ui/Icon";
import { addWeeks, differenceInCalendarWeeks, format, startOfWeek } from "date-fns";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import type { Pattern } from "../../db/types";
import { SEED_ORDER } from "../../workout/exerciseSuggestions";
import { PATTERN_LABEL } from "../../workout/labels";
import type { ProgressExercise, ProgressSet } from "../../workout/progress/types";
import type { TimerCredit } from "../../workout/progress/timerCredits";
import { weeklyVolume } from "../../workout/progress/weeklyVolume";
import {
  weekSuggestions,
  type Suggestion,
  type SuggestionRoutine,
} from "../../workout/progress/weekSuggestions";
import {
  rangeText,
  targetOf,
  targetStatus,
  weekAdvice,
  withTargets,
  type TargetStatus,
} from "../../workout/progress/weeklyGuide";
import { P } from "../P";
import { BalanceBar } from "./BalanceBar";
import { RoutinePickSheet } from "./RoutinePickSheet";
import { SuggestionCard } from "./SuggestionCard";

const patternName = (p: string) =>
  PATTERN_LABEL[p as Pattern] ?? p.charAt(0).toUpperCase() + p.slice(1).replace(/_/g, " ");

const Arrow = ({
  icon,
  label,
  enabled,
  onPress,
}: {
  icon: "chevron-left" | "chevron-right";
  label: string;
  enabled: boolean;
  onPress: () => void;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    disabled={!enabled}
    onPress={onPress}
    hitSlop={6}
    className="size-8 items-center justify-center rounded-lg bg-[#3a3a39]"
    style={{ opacity: enabled ? 1 : 0.3 }}
  >
    <Icon name={icon} size={16} color="#E5E5E7" />
  </Pressable>
);

const STATUS_COLOR: Record<TargetStatus, string> = {
  under: "#FF9F0A",
  in: "#30D158",
  over: "#FF9F0A",
};

const weekTitle = (offset: number, start: Date) =>
  offset === 0
    ? "This week"
    : offset === -1
      ? "Last week"
      : `Week of ${format(start, "d MMM yyyy")}`;

/**
 * A week's working sets per pattern, with a white tick at the 4-week average before it, then
 * that week's push / pull. Arrows page back to earlier weeks, as far as the first set. Last week
 * turns its short patterns into suggestion cards whose Add goes through `onAdd`, which writes,
 * shows the toast and calls `onUndone` if the user taps Undo.
 */
export const WeekVolumeCard = ({
  sets,
  exercises,
  credits,
  now,
  routines,
  onAdd,
}: {
  sets: ProgressSet[];
  exercises: Map<string, ProgressExercise>;
  credits: TimerCredit[];
  now: Date;
  routines: SuggestionRoutine[];
  onAdd: (card: Suggestion, onUndone: () => void) => void;
}) => {
  const [offset, setOffset] = useState(0);
  // The routine picked with "change", by pattern; forgotten when the week is paged away
  const [picked, setPicked] = useState<Map<string, number>>(new Map());
  // Adds by `${pattern}:${routineId}`, so a reload that changes the card's text can't show a stale
  // "Added"; kept across paging for as long as the tab stays mounted
  const [added, setAdded] = useState<Set<string>>(new Set());
  // The pattern whose routine is being changed
  const [changing, setChanging] = useState<string | null>(null);
  const page = (to: number) => {
    setOffset(to);
    setPicked(new Map());
  };
  const first = sets.find(s => s.source !== "log");
  if (!first) return null;
  const shown = addWeeks(now, offset);
  const start = startOfWeek(shown, { weekStartsOn: 1 });
  const oldest = -differenceInCalendarWeeks(now, new Date(first.startedAt), { weekStartsOn: 1 });
  const week = weeklyVolume(sets, exercises, shown, credits);
  const { push, pull } = week;
  // Every pattern with a suggested range shows, at 0 too, so a missing one stands out
  const rows = week.rows.length ? withTargets(week.rows) : [];
  const advice = weekAdvice(rows, push, pull, offset < 0);
  // Built from every pattern with a range even for an empty week, so a skipped week gets cards too
  const items =
    offset === -1
      ? weekSuggestions({
          rows: withTargets(week.rows),
          push,
          pull,
          sets,
          exercises,
          routines,
          seedOrder: SEED_ORDER,
          picked,
        })
      : null;
  const keyOf = (card: Suggestion) => `${card.pattern}:${card.routine?.id}`;
  const setAddedKey = (key: string, on: boolean) =>
    setAdded(prev => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });
  const scale = Math.max(
    ...rows.flatMap(r => {
      const t = targetOf(r.pattern);
      return [r.thisWeek, r.avg, t ? (t.max ?? t.min * 1.5) : 0];
    }),
    1
  );
  return (
    <View className="bg-[#2c2c2b] rounded-2xl p-3.5">
      <View className="flex-row items-center gap-2 mb-2.5">
        <Arrow
          icon="chevron-left"
          label="Earlier week"
          enabled={offset > oldest}
          onPress={() => page(offset - 1)}
        />
        <P
          className="flex-1 text-[13px] text-[#8e8e93] uppercase text-center"
          style={{ letterSpacing: 0.8 }}
          numberOfLines={1}
        >
          {weekTitle(offset, start)} · sets
        </P>
        <Arrow
          icon="chevron-right"
          label="Later week"
          enabled={offset < 0}
          onPress={() => page(offset + 1)}
        />
      </View>
      {!rows.length && (
        <P className="text-[14px] text-[#8e8e93] text-center py-3">No sets that week</P>
      )}
      <View className="gap-2">
        {rows.map(r => {
          const t = targetOf(r.pattern);
          const status = targetStatus(r.thisWeek, t);
          const bandEnd = t ? (t.max ?? scale) : 0;
          return (
            <View key={r.pattern} className="flex-row items-center gap-2">
              <P className="w-[112px] text-[14px] text-[#c7c7cc]" numberOfLines={1}>
                {patternName(r.pattern)}
              </P>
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
                      backgroundColor: "#30D1582E",
                      borderLeftWidth: 1,
                      borderRightWidth: t.max == null ? 0 : 1,
                      borderStyle: "dashed",
                      borderColor: "#30D15899",
                    }}
                  />
                )}
                <View
                  className="absolute top-0 bottom-0 left-0 rounded-full bg-[#0A84FF]"
                  style={{ width: `${(r.thisWeek / scale) * 100}%` }}
                />
                <View
                  className="absolute w-0.5 bg-[#E5E5E7]"
                  style={{ top: -3, bottom: -3, left: `${(r.avg / scale) * 100}%`, marginLeft: -1 }}
                />
              </View>
              <P
                className="w-[26px] text-[14px] text-right"
                fontFamily="Rubik-Medium"
                style={status ? { color: STATUS_COLOR[status] } : undefined}
              >
                {Number.isInteger(r.thisWeek) ? r.thisWeek : r.thisWeek.toFixed(1)}
              </P>
              <P className="w-[34px] text-[11px] text-[#6b6b6e] text-right">
                {t ? rangeText(t) : ""}
              </P>
            </View>
          );
        })}
      </View>
      {rows.length > 0 && (
        <View className="flex-row items-center mt-2.5">
          <P className="text-[12px] text-[#6b6b6e]">| = average of the 4 weeks before · </P>
          <View
            style={{
              width: 14,
              height: 8,
              marginRight: 4,
              backgroundColor: "#30D15840",
              borderWidth: 1,
              borderStyle: "dashed",
              borderColor: "#30D15899",
            }}
          />
          <P className="text-[12px] text-[#6b6b6e]">suggested</P>
        </View>
      )}
      {items
        ? items.length > 0 && (
            <View className="mt-3 pt-3 border-t border-[#3a3a39] gap-2">
              {items.map(item =>
                item.kind === "line" ? (
                  <AdviceLine key={item.text} text={item.text} />
                ) : (
                  <SuggestionCard
                    key={item.card.pattern}
                    card={item.card}
                    exercise={exercises.get(item.card.exercise?.id ?? "")}
                    added={!!item.card.routine && added.has(keyOf(item.card))}
                    onAdd={() => {
                      const key = keyOf(item.card);
                      setAddedKey(key, true);
                      onAdd(item.card, () => setAddedKey(key, false));
                    }}
                    onChange={() => setChanging(item.card.pattern)}
                  />
                )
              )}
            </View>
          )
        : advice.length > 0 && (
            <View className="mt-3 pt-3 border-t border-[#3a3a39] gap-1.5">
              {advice.map(line => (
                <AdviceLine key={line} text={line} />
              ))}
            </View>
          )}
      {offset === 0 && oldest <= -1 && (
        <Pressable
          accessibilityRole="button"
          onPress={() => page(-1)}
          hitSlop={6}
          className={advice.length ? undefined : "mt-3 pt-3 border-t border-[#3a3a39]"}
        >
          <P className={`text-[12px] text-[#8e8e93] ${advice.length ? "mt-2" : ""}`}>
            Suggestions for next week are on Last week
          </P>
        </Pressable>
      )}
      {rows.length > 0 && <BalanceBar push={push} pull={pull} past={offset < 0} />}
      <RoutinePickSheet
        visible={changing !== null}
        routines={routines}
        onPick={id => {
          if (changing) setPicked(prev => new Map(prev).set(changing, id));
          setChanging(null);
        }}
        onClose={() => setChanging(null)}
      />
    </View>
  );
};

const AdviceLine = ({ text }: { text: string }) => (
  <View className="flex-row gap-2">
    <View className="size-1.5 rounded-full bg-[#FF9F0A] mt-[7px]" />
    <P className="flex-1 text-[13px] text-[#e5e5e7]">{text}</P>
  </View>
);
