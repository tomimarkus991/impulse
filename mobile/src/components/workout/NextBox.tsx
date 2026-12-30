import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { STOP_SHORT, STOP_SHORT_WHY } from "../../workout/loadPlan";
import { PLAN_RULE, type NextTarget } from "../../workout/nextTarget";
import { P } from "../P";
import { AskSheet } from "../ui/AskSheet";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";

/**
 * The frame round the workout's next set: what's next, the one target to follow in big type, the
 * rule behind it and what the same set did before, then `children` (the row with its ✓). Green
 * for a work set, the warm-up colour for a warm-up. The plan's rule says why on a tap. `aimColor`
 * tints the big target: a work set's is the card's Goal blue, so the two read as the same thing.
 */
export const NextBox = ({
  target,
  color,
  fill,
  aimColor = "#FFFFFF",
  children,
}: {
  target: NextTarget;
  color: string;
  fill: string;
  aimColor?: string;
  children?: React.ReactNode;
}) => {
  const [why, setWhy] = useState(false);
  const planRule = target.rule === PLAN_RULE;
  return (
    <View
      className="gap-1 px-2.5 pt-2 pb-2.5 rounded-[16px]"
      style={{ borderWidth: 2, borderColor: color, backgroundColor: fill }}
    >
      <P className="text-[12px] uppercase tracking-wide" fontFamily="Rubik-Bold" style={{ color }}>
        {target.head}
      </P>
      <P className="text-[26px] leading-[30px]" fontFamily="Rubik-Bold" style={{ color: aimColor }}>
        {target.aim}
      </P>
      {target.rule && (
        <Pressable
          accessibilityRole={planRule ? "button" : "text"}
          accessibilityLabel={planRule ? `${target.rule}, why` : target.rule}
          disabled={!planRule}
          onPress={() => setWhy(true)}
          hitSlop={6}
          className="flex-row items-center gap-1.5 self-start"
        >
          <Icon name="flame" size={15} />
          <P
            className="text-[14px] text-[#d1d1d6]"
            style={
              planRule ? { textDecorationLine: "underline", textDecorationStyle: "dashed" } : null
            }
          >
            {target.rule}
          </P>
        </Pressable>
      )}
      {target.history && <P className="text-[13px] text-[#8e8e93]">{target.history}</P>}
      {children ? <View className="mt-1.5">{children}</View> : null}
      {why && (
        <AskSheet title={STOP_SHORT} body={STOP_SHORT_WHY} onCancel={() => setWhy(false)}>
          <RealButton variant="neutral" title="Got it" onPress={() => setWhy(false)} />
        </AskSheet>
      )}
    </View>
  );
};
