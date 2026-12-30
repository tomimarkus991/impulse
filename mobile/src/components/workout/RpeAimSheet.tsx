import React from "react";
import { View } from "react-native";
import { RESERVE_WHY, RPE_AIMS, rpeInfo } from "../../workout/rpe";
import { P } from "../P";
import { Sheet } from "../ui/Sheet";

/**
 * "What to aim for", from the finish page's "How hard was it?" title: not every workout should be
 * a 10. The effort bands across the weeks, then why sets stop with reps left, with the studies.
 */
export const RpeAimSheet = ({ onClose }: { onClose: () => void }) => (
  <Sheet visible onClose={onClose}>
    <View className="gap-1">
      <P className="text-xl" fontFamily="Rubik-SemiBold">
        What to aim for
      </P>
      <P className="text-[15px] text-[#a1a1a6]">
        Not every workout should be a 10. Hard enough to grow, easy enough to come back.
      </P>
    </View>
    <View>
      {RPE_AIMS.map((a, i) => {
        // 10's deep red needs white text; the lighter colours read best in near-black
        const { color } = rpeInfo(a.value);
        return (
          <View
            key={a.range}
            className="flex-row items-start gap-3 py-3"
            style={i > 0 ? { borderTopWidth: 1, borderTopColor: "#3a3a39" } : undefined}
          >
            <View
              className="min-w-[56px] items-center rounded-[8px] px-1.5 py-1"
              style={{ backgroundColor: color }}
            >
              <P
                className="text-[15px]"
                fontFamily="Rubik-ExtraBold"
                style={{ color: a.value === 10 ? "#fff" : "#111" }}
              >
                {a.range}
              </P>
            </View>
            <View className="flex-1 gap-0.5">
              <P className="text-[16px]" fontFamily="Rubik-SemiBold">
                {a.title}
              </P>
              <P className="text-[14px] text-[#a1a1a6]">{a.text}</P>
            </View>
          </View>
        );
      })}
    </View>
    <View className="gap-2.5 pt-1">
      <P className="text-[13px] uppercase tracking-wider text-[#8e8e93]" fontFamily="Rubik-Bold">
        Why leave reps in reserve
      </P>
      {RESERVE_WHY.map(w => (
        <View key={w.source} className="gap-0.5">
          <P className="text-[15px] text-[#e5e5e7]">{w.text}</P>
          <P className="text-[12px] text-[#8e8e93]">{w.source}</P>
        </View>
      ))}
    </View>
  </Sheet>
);
