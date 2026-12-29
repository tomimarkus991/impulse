import React from "react";
import { Pressable, View } from "react-native";
import { P } from "../P";
import { Lip } from "./Lip";

/**
 * A small pressable pill (design-library RealButton feel): solid colour with a darker 4px
 * bottom lip. Pressing sinks it 2px and thins the lip, so it feels physically pushed.
 * Selected chips turn primary and glow in their own colour.
 */
export const RealChip = ({
  label,
  selected,
  badge,
  accessibilityLabel,
  fill,
  onPress,
}: {
  label: string;
  selected?: boolean;
  /** A small tag after the label, e.g. "Suggested" */
  badge?: string;
  /** For a label that says too little read out, e.g. "M" for Monday */
  accessibilityLabel?: string;
  /** Shares a row with its siblings, without side padding, e.g. 7 weekday chips */
  fill?: boolean;
  onPress: () => void;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={
      accessibilityLabel ?? (badge ? `${label}, ${badge.toLowerCase()}` : undefined)
    }
    accessibilityState={{ selected: !!selected }}
    onPress={onPress}
    style={fill ? { flex: 1 } : undefined}
  >
    {({ pressed }) => (
      <Lip
        pressed={pressed}
        lip={4}
        sink={2}
        color={selected ? "#0A84FF" : "#3a3a39"}
        lipColor={selected ? "#0060c0" : "#1f1f1e"}
        // Chips sharing a row are nearly square, so a pill radius would make circles
        radius={fill ? 12 : 20}
        height={40}
        style={{
          shadowColor: selected ? "#0A84FF" : "#000",
          shadowOpacity: selected ? 0.55 : 0.4,
          shadowRadius: selected ? 10 : 5,
          shadowOffset: { width: 0, height: 3 },
          elevation: pressed ? 1 : 4,
        }}
        faceStyle={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 6,
          paddingHorizontal: fill ? 0 : 16,
        }}
      >
        <P className="text-[14px] text-white">{label}</P>
        {badge && (
          <View
            className="rounded-md px-1.5 py-0.5"
            style={{ backgroundColor: "rgba(255,255,255,0.18)" }}
          >
            <P className="text-[11px] text-white" fontFamily="Rubik-Medium">
              {badge}
            </P>
          </View>
        )}
      </Lip>
    )}
  </Pressable>
);
