import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useState } from "react";
import { Pressable, TextInput, TextStyle, View } from "react-native";
import { colors } from "../../../config";

// Android adds font padding that pushes TextInput text off-centre and clips it
export const inputTextStyle: TextStyle = {
  textAlignVertical: "center",
  includeFontPadding: false,
  paddingVertical: 0,
};

const PER_ROW = 5;

// Extra hues offered by the custom swatch, on top of the palette
const CUSTOM_HUES = [
  "#f43f5e",
  "#fb7185",
  "#f97316",
  "#f59e0b",
  "#facc15",
  "#a3e635",
  "#22c55e",
  "#10b981",
  "#14b8a6",
  "#06b6d4",
  "#0ea5e9",
  "#6366f1",
  "#8b5cf6",
  "#a855f7",
  "#d946ef",
  "#78716c",
];
const DEFAULT_CUSTOM = "#14b8a6";
const HEX = /^#?([0-9a-f]{6})$/i;

interface Props {
  selected: string;
  onSelect: (color: string) => void;
  size?: number;
  palette?: Record<string, string>;
  /** Adds a last swatch that opens a picker for any colour */
  allowCustom?: boolean;
}

const Swatch = ({
  label,
  color,
  selected,
  size,
  onPress,
  icon,
}: {
  label: string;
  color: string;
  selected: boolean;
  size: number;
  onPress: () => void;
  icon?: boolean;
}) => (
  <Pressable
    accessibilityLabel={label}
    accessibilityState={{ selected }}
    onPress={onPress}
    hitSlop={6}
    style={{
      width: size + 8,
      height: size + 8,
      borderRadius: (size + 8) / 2,
      borderWidth: 2,
      borderColor: selected ? "#FFFFFF" : "transparent",
      alignItems: "center",
      justifyContent: "center",
    }}
  >
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {icon && <Ionicons name="color-palette" size={size * 0.55} color="#fff" />}
    </View>
  </Pressable>
);

export const ColorSwatches = ({
  selected,
  onSelect,
  size = 32,
  palette = colors.events,
  allowCustom = false,
}: Props) => {
  const inPalette = Object.values(palette).some(c => c.toLowerCase() === selected.toLowerCase());
  const [custom, setCustom] = useState(inPalette ? DEFAULT_CUSTOM : selected);
  const [picking, setPicking] = useState(false);
  const [hex, setHex] = useState(custom.replace("#", ""));

  const pickCustom = (color: string) => {
    setCustom(color);
    setHex(color.replace("#", ""));
    onSelect(color);
  };

  const swatches = Object.entries(palette);
  const all: [string, string][] = allowCustom ? [...swatches, ["custom", custom]] : swatches;
  const rows = [all.slice(0, PER_ROW), all.slice(PER_ROW)];

  return (
    <View className="gap-3">
      {rows.map((row, i) => (
        <View key={i} className="flex-row justify-between">
          {row.map(([name, color]) =>
            name === "custom" && allowCustom ? (
              <Swatch
                key="custom"
                label="Custom colour"
                color={custom}
                size={size}
                icon
                selected={!inPalette}
                onPress={() => {
                  setPicking(p => !p);
                  onSelect(custom);
                }}
              />
            ) : (
              <Swatch
                key={color}
                label={name}
                color={color}
                size={size}
                selected={color.toLowerCase() === selected.toLowerCase()}
                onPress={() => {
                  setPicking(false);
                  onSelect(color);
                }}
              />
            )
          )}
        </View>
      ))}
      {allowCustom && picking && (
        <View className="gap-3 p-3 rounded-[14px] bg-[#2c2c2b]">
          {[CUSTOM_HUES.slice(0, 8), CUSTOM_HUES.slice(8)].map((row, i) => (
            <View key={i} className="flex-row justify-between">
              {row.map(c => (
                <Swatch
                  key={c}
                  label={c}
                  color={c}
                  size={26}
                  selected={c.toLowerCase() === selected.toLowerCase()}
                  onPress={() => pickCustom(c)}
                />
              ))}
            </View>
          ))}
          <View className="flex-row items-center gap-2 h-[44px] px-3 rounded-[12px] bg-[#222221]">
            <View
              style={{
                width: 20,
                height: 20,
                borderRadius: 10,
                backgroundColor: custom,
              }}
            />
            <TextInput
              accessibilityLabel="Hex colour"
              value={hex}
              onChangeText={t => {
                setHex(t);
                const m = HEX.exec(t.trim());
                if (m) pickCustom(`#${m[1].toLowerCase()}`);
              }}
              placeholder="hex, e.g. ff69b4"
              placeholderTextColor="#8e8e93"
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={7}
              cursorColor="#fff"
              className="flex-1 text-base text-white"
              style={[inputTextStyle, { fontFamily: "Rubik-Regular" }]}
            />
          </View>
        </View>
      )}
    </View>
  );
};
