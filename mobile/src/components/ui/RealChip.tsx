import React from "react";
import { Pressable, View } from "react-native";
import { P } from "../P";
import { Icon, type IconName } from "./Icon";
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
  icon,
  accessibilityLabel,
  fill,
  disabled,
  onPress,
}: {
  label: string;
  selected?: boolean;
  /** Before the label, e.g. a meal's sun or moon */
  icon?: IconName;
  /** A small tag after the label, e.g. "Suggested" */
  badge?: string;
  /** For a label that says too little read out, e.g. "M" for Monday */
  accessibilityLabel?: string;
  /** Shares a row with its siblings, without side padding, e.g. 7 weekday chips */
  fill?: boolean;
  /** Can't be picked: greyed and struck through, e.g. a group an injury rules out */
  disabled?: boolean;
  onPress: () => void;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={
      accessibilityLabel ?? (badge ? `${label}, ${badge.toLowerCase()}` : undefined)
    }
    accessibilityState={{ selected: !!selected, disabled: !!disabled }}
    disabled={disabled}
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
        {icon && <Icon name={icon} size={18} />}
        <View>
          <P className="text-[14px] text-white" style={disabled ? { color: "#8e8e93" } : undefined}>
            {label}
          </P>
          {/* Android drops textDecorationLine on custom fonts, so the strike is drawn */}
          {disabled && (
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: "22%",
                height: 1.5,
                backgroundColor: "#8e8e93",
              }}
            />
          )}
        </View>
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
