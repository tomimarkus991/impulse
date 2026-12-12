import React from "react";
import { Pressable, View } from "react-native";
import {
  AREA_GROUPS,
  AREA_GROUP_LABEL,
  INTENSITIES,
  MASSAGE_TYPES,
  MASSAGE_TYPE_LABEL,
  isGroupOn,
  toggleGroup,
  type MassageType,
} from "../../workout/massage";
import type { PainEntry } from "../../workout/pain";
import { togglePainSpot } from "../../workout/setTags";
import { P } from "../P";
import { Lip } from "../ui/Lip";
import { PainPicker } from "../workout/PainPicker";
import { Chips } from "./Chips";

const ORANGE = "#FF9F0A";
const ORANGE_LIP = "#b36b00";
const BLUE = "#0A84FF";
const BLUE_LIP = "#0060c0";
const GREY = "#3a3a39";
const GREY_LIP = "#1f1f1e";

const Label = ({ children }: { children: string }) => (
  <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">{children}</P>
);

/** A pressable rounded rectangle with a lip (never a full pill): a quick-area chip or a segment */
const LipPress = ({
  label,
  selected,
  color,
  lipColor,
  onPress,
  accessibilityLabel,
  role,
  flex,
}: {
  label: string;
  selected: boolean;
  color: string;
  lipColor: string;
  onPress: () => void;
  accessibilityLabel?: string;
  role: "button" | "radio";
  flex?: boolean;
}) => (
  <Pressable
    accessibilityRole={role}
    accessibilityState={{ selected }}
    accessibilityLabel={accessibilityLabel}
    onPress={onPress}
    style={flex ? { flex: 1 } : undefined}
  >
    {({ pressed }) => (
      <Lip
        pressed={pressed}
        lip={4}
        sink={2}
        color={selected ? color : GREY}
        lipColor={selected ? lipColor : GREY_LIP}
        radius={10}
        height={40}
        style={{
          shadowColor: selected ? color : "#000",
          shadowOpacity: selected ? 0.5 : 0.35,
          shadowRadius: selected ? 8 : 4,
          shadowOffset: { width: 0, height: 3 },
          elevation: pressed ? 1 : 3,
        }}
        faceStyle={{ alignItems: "center", justifyContent: "center", paddingHorizontal: 12 }}
      >
        <P
          className="text-[14px]"
          fontFamily={selected ? "Rubik-SemiBold" : "Rubik-Medium"}
          style={{ color: selected ? "#fff" : "#E5E5E7" }}
        >
          {label}
        </P>
      </Lip>
    )}
  </Pressable>
);

/**
 * The massage part of the body log sheet: the areas (quick-area chips that pick a group of spots
 * in one tap, and the body picker for single spots), the type and the intensity 1–5
 */
export const MassageForm = ({
  spots,
  onSpots,
  type,
  onType,
  intensity,
  onIntensity,
}: {
  spots: PainEntry[];
  onSpots: (update: (spots: PainEntry[]) => PainEntry[]) => void;
  type: MassageType | null;
  onType: (type: MassageType | null) => void;
  intensity: number;
  onIntensity: (n: number) => void;
}) => (
  <>
    <View className="gap-2">
      <Label>Areas</Label>
      <View className="flex-row flex-wrap gap-2">
        {AREA_GROUPS.map(g => (
          <LipPress
            key={g}
            role="button"
            label={AREA_GROUP_LABEL[g]}
            selected={isGroupOn(spots, g)}
            color={BLUE}
            lipColor={BLUE_LIP}
            onPress={() => onSpots(s => toggleGroup(s, g))}
          />
        ))}
      </View>
      <PainPicker
        spots={spots}
        scores={false}
        hint="Or tap where you were massaged"
        onPick={spot =>
          onSpots(p =>
            togglePainSpot({ tags: ["pain"], pain: p }, spot).pain.map(s => ({ ...s, score: 0 }))
          )
        }
        onScore={() => {}}
      />
    </View>

    <View className="gap-2">
      <Label>Type</Label>
      <Chips options={MASSAGE_TYPES} labels={MASSAGE_TYPE_LABEL} value={type} onChange={onType} />
    </View>

    <View className="gap-2">
      <Label>Intensity</Label>
      <View className="flex-row gap-2" accessibilityRole="radiogroup">
        {INTENSITIES.map(n => (
          <LipPress
            key={n}
            flex
            role="radio"
            label={String(n)}
            accessibilityLabel={`Intensity ${n} of 5`}
            selected={n === intensity}
            color={ORANGE}
            lipColor={ORANGE_LIP}
            onPress={() => onIntensity(n)}
          />
        ))}
      </View>
      <View className="flex-row justify-between">
        <P className="text-[12px] text-[#8e8e93]">Gentle</P>
        <P className="text-[12px] text-[#8e8e93]">Hard</P>
      </View>
    </View>
  </>
);
