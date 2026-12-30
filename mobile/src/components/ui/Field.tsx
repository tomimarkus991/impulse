import { Icon } from "./Icon";
import React, { useState } from "react";
import { Pressable, TextInput, TextInputInstance, TextInputProps, View } from "react-native";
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
  onClear,
  right,
  ...props
}: {
  label?: string;
  ref?: React.Ref<TextInputInstance>;
  /** Shows a clear (×) button inside the field while it has text */
  onClear?: () => void;
  /** Sits inside the field at its right edge, like a unit or a toggle chip */
  right?: React.ReactNode;
} & TextInputProps) => {
  const clearable = !!onClear && !!props.value;
  const [focused, setFocused] = useState(false);
  const edge = focused ? FOCUSED : REST;
  return (
    <View className="gap-1.5">
      {label && <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">{label}</P>}
      <View>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor="#8e8e93"
          cursorColor="#fff"
          // A multiline field starts a few lines tall and grows with its text, up to a limit
          className={`${props.multiline ? "min-h-[110px] max-h-[240px] py-3" : "h-[50px]"} px-4 rounded-[14px] text-base text-white bg-[#262625]`}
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
              // With no font padding, Android can trim the tops of Rubik's letters (and the
              // placeholder's) unless the line is given room
              fontSize: 17,
              lineHeight: 23,
              borderWidth: 1,
              borderBottomWidth: 4,
              shadowOffset: { width: 0, height: 4 },
              elevation: focused ? 6 : 3,
              ...edge,
            },
            (clearable || right != null) && { paddingRight: 44 },
            props.multiline && { textAlignVertical: "top" as const, paddingVertical: 12 },
            style,
          ]}
          {...props}
        />
        {clearable && (
          // Above the bottom lip, so the × sits in the middle of the field's face. Android stacks
          // by elevation, so it needs more than the field's own 3–6 to stay on top
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            onPress={onClear}
            hitSlop={8}
            className="absolute right-2 top-0 bottom-[4px] w-9 items-center justify-center"
            style={{ elevation: 8, zIndex: 1 }}
          >
            <Icon name="clear" size={20} color="#8e8e93" />
          </Pressable>
        )}
        {right != null && !clearable && (
          <View
            className="absolute right-1.5 top-0 bottom-[4px] justify-center"
            style={{ elevation: 8, zIndex: 1 }}
          >
            {right}
          </View>
        )}
      </View>
    </View>
  );
};

/** Parses a numeric field: "" → null, otherwise a finite number or null. */
export const toNumber = (text: string) => {
  const n = Number(text.replace(",", "."));
  return text.trim() === "" || !Number.isFinite(n) ? null : n;
};
