import React, { useState } from "react";
import { TextInput, TextInputInstance, TextInputProps, View } from "react-native";
import { inputTextStyle } from "../calendar/addSheet/ColorSwatches";
import { P } from "../P";

// Depth: a raised well with a light top edge, a darker bottom lip and a drop shadow.
// Focus swaps the edges to primary and adds a soft glow in the same colour.
const REST = {
  borderColor: "#3a3a39",
  borderBottomColor: "#121212",
  shadowColor: "#000",
  shadowOpacity: 0.45,
  shadowRadius: 6,
};
const FOCUSED = {
  borderColor: "#0A84FF",
  borderBottomColor: "#0060c0",
  shadowColor: "#0A84FF",
  shadowOpacity: 0.5,
  shadowRadius: 10,
};

export const Field = ({
  label,
  onFocus,
  onBlur,
  style,
  ...props
}: { label?: string; ref?: React.Ref<TextInputInstance> } & TextInputProps) => {
  const [focused, setFocused] = useState(false);
  const edge = focused ? FOCUSED : REST;
  return (
    <View className="gap-1.5">
      {label && <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">{label}</P>}
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#8e8e93"
        cursorColor="#fff"
        className="h-[50px] px-4 rounded-[14px] text-base text-white bg-[#262625]"
        onFocus={e => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={e => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[
          inputTextStyle,
          {
            fontFamily: "Rubik-Regular",
            borderWidth: 1,
            borderBottomWidth: 4,
            shadowOffset: { width: 0, height: 4 },
            elevation: focused ? 6 : 3,
            ...edge,
          },
          style,
        ]}
        {...props}
      />
    </View>
  );
};

/** Parses a numeric field: "" → null, otherwise a finite number or null. */
export const toNumber = (text: string) => {
  const n = Number(text.replace(",", "."));
  return text.trim() === "" || !Number.isFinite(n) ? null : n;
};
