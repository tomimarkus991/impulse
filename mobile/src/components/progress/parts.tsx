import React, { ReactNode } from "react";
import { View } from "react-native";
import { P } from "../P";

/** The › at the end of every tappable progress card and row. */
export const Chevron = () => (
  <P className="text-[22px] text-[#6b6b6e]" style={{ lineHeight: 24 }}>
    ›
  </P>
);

/** An uppercase grey label row: "THIS WEEK · SETS" on the left, a note or link on the right. */
export const Label = ({ left, right }: { left: string; right?: ReactNode }) => (
  <View className="flex-row items-center justify-between mb-2.5">
    <P className="text-[13px] text-[#8e8e93] uppercase" style={{ letterSpacing: 0.8 }}>
      {left}
    </P>
    {typeof right === "string" ? (
      <P className="text-[13px] text-[#8e8e93]" style={{ letterSpacing: 0.8 }}>
        {right}
      </P>
    ) : (
      right
    )}
  </View>
);
