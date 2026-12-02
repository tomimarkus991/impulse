import React from "react";
import { TextInput, TextInputProps, View } from "react-native";
import { inputTextStyle } from "../calendar/addSheet/ColorSwatches";
import { P } from "../P";

export const Field = ({
  label,
  ...props
}: { label: string; ref?: React.Ref<TextInput> } & TextInputProps) => (
  <View className="gap-1.5">
    <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">{label}</P>
    <TextInput
      accessibilityLabel={label}
      placeholderTextColor="#8e8e93"
      cursorColor="#fff"
      className="h-[48px] px-4 rounded-[14px] text-base text-white bg-[#222221]"
      style={[inputTextStyle, { fontFamily: "Rubik-Regular" }]}
      {...props}
    />
  </View>
);

/** Parses a numeric field: "" → null, otherwise a finite number or null. */
export const toNumber = (text: string) => {
  const n = Number(text.replace(",", "."));
  return text.trim() === "" || !Number.isFinite(n) ? null : n;
};
