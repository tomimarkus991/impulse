import React from "react";
import { Pressable, View } from "react-native";
import type { GoalRow } from "../../workout/goalProgress";
import { goalBestLabel } from "../../workout/progress/format";
import { P } from "../P";
import { Chevron } from "./parts";

const YELLOW = "#FFD60A";
const GREY = "#8e8e93";
const GREEN = "#30D158";
const BLUE = "#0A84FF";

const weeksText = (weeks: boolean[]) => {
  const n = weeks.filter(Boolean).length;
  return n === 4 ? "every week for 4 weeks" : n === 0 ? "not in the last 4 weeks" : `${n} of the last 4 weeks`;
};

const Row = ({ row, onPress }: { row: GoalRow; onPress: () => void }) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={`${row.name}, ${row.reachedAt ? `reached ${row.reachedAt}` : `now ${row.now ?? "none"}, goal ${row.target}`}`}
    onPress={onPress}
    className="flex-row items-center gap-2 py-2 active:opacity-60"
  >
    <View className="flex-1">
      <P className="text-[15px]" fontFamily="Rubik-SemiBold" numberOfLines={1}>
        {row.name}
      </P>
      {row.reachedAt ? (
        <P className="text-[13px] mt-0.5" style={{ color: GREEN }} fontFamily="Rubik-Medium">
          ✓ Reached {row.reachedAt} · {row.target}
        </P>
      ) : (
        <P className="text-[13px] mt-0.5" style={{ color: "#d1d1d6" }}>
          {row.now ? (
            <>
              now{" "}
              <P className="text-[13px]" style={{ color: YELLOW }} fontFamily="Rubik-SemiBold">
                {row.now}
              </P>
            </>
          ) : (
            "now: none in 4 weeks"
          )}
          {` · goal ${row.target}`}
        </P>
      )}
      {row.best && !row.reachedAt && (
        <P className="text-[12px] mt-0.5" style={{ color: GREY }}>
          {goalBestLabel(row.kind)} {row.best.text} · {row.best.date}
        </P>
      )}
      <View className="h-1.5 mt-2 rounded-full bg-[#3a3a39]">
        <View
          className="h-full rounded-full"
          style={{ width: `${(row.reachedAt ? 1 : row.fraction) * 100}%`, backgroundColor: row.reachedAt ? GREEN : BLUE }}
        />
        {row.best && !row.reachedAt && (
          <View
            accessible={false}
            style={{
              position: "absolute",
              top: -3,
              width: 2,
              height: 12,
              borderRadius: 1,
              backgroundColor: GREY,
              left: `${Math.min(1, row.best.value / row.targetValue) * 100}%`,
            }}
          />
        )}
      </View>
      <View className="flex-row items-center gap-1 mt-1.5">
        {row.weeks.map((on, i) => (
          <View key={i} style={{ width: 7, height: 7, borderRadius: 2, backgroundColor: on ? GREEN : "#3a3a39" }} />
        ))}
        <P className="text-[11px] ml-1" style={{ color: GREY }}>
          {weeksText(row.weeks)}
        </P>
      </View>
    </View>
    <Chevron />
  </Pressable>
);

/** Spec 2026-12-28 A: every goal and plan, now against the target, with how often it's trained. */
export const GoalsCard = ({
  rows,
  onOpen,
  onAdd,
}: {
  rows: GoalRow[];
  onOpen: (row: GoalRow) => void;
  onAdd: () => void;
}) => (
  <View className="bg-[#222221] rounded-[18px] p-3">
    <View className="flex-row items-center justify-between min-h-[32px]">
      <P className="text-[13px] tracking-widest" style={{ color: GREY }} fontFamily="Rubik-Medium">
        {rows.length ? `GOALS · ${rows.length}` : "GOALS"}
      </P>
      <Pressable accessibilityRole="button" accessibilityLabel="Add a goal" hitSlop={8} onPress={onAdd}>
        <P className="text-[15px]" style={{ color: BLUE }} fontFamily="Rubik-Medium">
          + Goal
        </P>
      </Pressable>
    </View>
    {rows.length ? (
      rows.map((r, i) => (
        <View key={r.key} className={i ? "border-t border-[#2c2c2b]" : undefined}>
          <Row row={r} onPress={() => onOpen(r)} />
        </View>
      ))
    ) : (
      <Pressable accessibilityRole="button" onPress={onAdd} className="py-2 active:opacity-60">
        <P className="text-[15px]">Set a goal</P>
      </Pressable>
    )}
  </View>
);
