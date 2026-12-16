import MaskedView from "@react-native-masked-view/masked-view";
import { format } from "date-fns";
import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import { View, type ViewProps } from "react-native";
import { changeColor, signed } from "../../measure/display";
import type { SummaryRow } from "../../measure/flow";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";
import { Confetti } from "../workout/Confetti";
import { StepBody } from "./StepBody";

const GREEN = "#30D158";
// Blue to teal: the big number is a change, not a verdict, so not green or orange (spec 8 §3.7)
const HOT = ["#0A84FF", "#64D2FF"] as const;
const HOT_SIZE = 44;

// The package's class types predate React 19's JSX types; RestPicker hands it on as a prop instead
const Masked = MaskedView as unknown as React.ComponentType<
  ViewProps & { maskElement: React.ReactElement }
>;

/** One gradient number, the screen's "hot" figure */
const HotNumber = ({ text }: { text: string }) => {
  const label = (
    <P
      className="text-center"
      fontFamily="Rubik-ExtraBold"
      style={{ fontSize: HOT_SIZE, lineHeight: HOT_SIZE * 1.2, fontVariant: ["tabular-nums"] }}
    >
      {text}
    </P>
  );
  return (
    <Masked maskElement={label} accessible accessibilityLabel={text}>
      <LinearGradient colors={HOT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
        <View style={{ opacity: 0 }}>{label}</View>
      </LinearGradient>
    </Masked>
  );
};

/**
 * After Save: measuring happens about once a month, so it gets a moment. Confetti from the ✓, the
 * biggest change as the hot number, every change, and when the card asks again.
 */
export const SavedStep = ({
  now,
  rows,
  biggest,
  weightChange,
  pumped,
  next,
  onDone,
}: {
  now: Date;
  rows: SummaryRow[];
  biggest: { label: string; change: number; since: string } | null;
  /** Against the last calm session's weight, kg */
  weightChange: number | null;
  pumped: boolean;
  next: Date;
  onDone: () => void;
}) => {
  const [confetti, setConfetti] = useState(true);
  const changed = pumped ? [] : rows.filter(r => r.change != null);
  const spots = rows.length;
  return (
    <StepBody buttons={<RealButton title="Done" onPress={onDone} />}>
      <View className="items-center gap-2 pt-10">
        <View
          className="size-24 items-center justify-center rounded-full"
          style={{
            backgroundColor: GREEN,
            shadowColor: GREEN,
            shadowOpacity: 0.5,
            shadowRadius: 20,
            elevation: 12,
          }}
        >
          <Icon name="check" size={52} color="#fff" />
          {confetti && (
            <View className="absolute left-1/2 top-1/2">
              <Confetti accent={GREEN} onDone={() => setConfetti(false)} />
            </View>
          )}
        </View>
        <P className="pt-3 text-[28px]" fontFamily="Rubik-Bold" accessibilityRole="header">
          Measured!
        </P>
        <P className="text-[15px] text-[#a1a1a6]">
          {`${spots === 1 ? "1 spot" : `${spots} spots`} · ${format(now, "EEE d MMM")}`}
        </P>
      </View>
      {biggest && (
        <View className="items-center">
          <HotNumber text={`${signed(biggest.change)} cm`} />
          <P className="text-[15px] text-[#a1a1a6]">
            {`${biggest.label} since ${format(new Date(biggest.since), "d MMM")}`}
          </P>
        </View>
      )}
      {(changed.length > 0 || weightChange != null) && (
        <View className="rounded-[18px] bg-[#222221] px-4 py-1">
          {changed.map((r, i) => (
            <View
              key={`${r.site}.${r.side}`}
              className={`flex-row justify-between py-3 ${i === 0 ? "" : "border-t border-[#2c2c2b]"}`}
            >
              <P className="text-[15px]">{r.label}</P>
              <P
                className="text-[15px]"
                fontFamily="Rubik-SemiBold"
                style={{ color: changeColor(r.change!), fontVariant: ["tabular-nums"] }}
              >
                {signed(r.change!)}
              </P>
            </View>
          ))}
          {weightChange != null && (
            <View
              className={`flex-row justify-between py-3 ${changed.length ? "border-t border-[#2c2c2b]" : ""}`}
            >
              <P className="text-[15px]">Weight</P>
              <P
                className="text-[15px] text-[#8e8e93]"
                fontFamily="Rubik-Medium"
                style={{ fontVariant: ["tabular-nums"] }}
              >
                {`${signed(weightChange)} kg`}
              </P>
            </View>
          )}
        </View>
      )}
      {pumped && (
        <P className="text-[14px] text-center text-[#8e8e93]">
          Marked pumped, so it&apos;s left out of change since last.
        </P>
      )}
      <View className="items-center">
        <View className="rounded-full bg-[#1c2a1f] px-4 py-2">
          <P className="text-[14px]" fontFamily="Rubik-SemiBold" style={{ color: GREEN }}>
            {`Next check around ${format(next, "d MMM")}`}
          </P>
        </View>
      </View>
    </StepBody>
  );
};
