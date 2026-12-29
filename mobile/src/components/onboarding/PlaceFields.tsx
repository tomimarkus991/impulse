import React from "react";
import { Pressable, View } from "react-native";
import { GEAR_LABEL, PLACE_LABEL, type Gear, type PlaceKind } from "../../settings/profile";
import { P } from "../P";
import { MultiChips, optionsOf } from "../ui/Chips";
import type { IconName } from "../ui/Icon";
import { Lip } from "../ui/Lip";
import { tint } from "../ui/tint";
import { IconTile } from "./OptionCard";

const GEAR_OPTIONS = optionsOf(GEAR_LABEL);
const PLACES = Object.keys(PLACE_LABEL) as PlaceKind[];
// Each tile takes its icon's own hue
const LOOK: Record<PlaceKind, { icon: IconName; color: string }> = {
  gym: { icon: "barbell", color: "#FF9F0A" },
  home: { icon: "home", color: "#30D158" },
  both: { icon: "swap", color: "#5E5CE6" },
};
const FACE = "#2c2c2b";

/** Gym, Home and Both as three big lipped tiles. */
const PlaceTiles = ({
  place,
  onPlace,
}: {
  place: PlaceKind | null;
  onPlace: (place: PlaceKind) => void;
}) => (
  <View className="flex-row gap-2.5">
    {PLACES.map(p => {
      const on = p === place;
      const { icon, color } = LOOK[p];
      return (
        <Pressable
          key={p}
          className="flex-1"
          accessibilityRole="button"
          accessibilityLabel={PLACE_LABEL[p]}
          accessibilityState={{ selected: on }}
          onPress={() => onPlace(p)}
        >
          {({ pressed }) => (
            <Lip
              pressed={pressed}
              lip={5}
              sink={3}
              color={on ? tint(color, 0.24) : FACE}
              lipColor="rgba(0,0,0,0.5)"
              radius={16}
              faceStyle={{
                alignItems: "center",
                gap: 8,
                paddingVertical: 14,
                borderWidth: 2,
                borderColor: on ? color : FACE,
              }}
            >
              <IconTile icon={icon} color={color} size={50} picked={on} />
              <P className="text-[16px]" fontFamily="Rubik-SemiBold">
                {PLACE_LABEL[p]}
              </P>
            </Lip>
          )}
        </Pressable>
      );
    })}
  </View>
);

/** Gym / Home / Both, and the home gear once Home or Both is picked: the first-launch question and Settings. */
export const PlaceFields = ({
  place,
  gear,
  onPlace,
  onGear,
}: {
  place: PlaceKind | null;
  gear: Gear[];
  onPlace: (place: PlaceKind) => void;
  onGear: (gear: Gear[]) => void;
}) => (
  <View className="gap-6">
    <PlaceTiles place={place} onPlace={onPlace} />
    {place && place !== "gym" && (
      <View className="gap-3">
        <P className="text-[17px]" fontFamily="Rubik-SemiBold">
          What do you have at home?
        </P>
        <MultiChips options={GEAR_OPTIONS} values={gear} onChange={onGear} />
      </View>
    )}
  </View>
);
