import React from "react";
import { View } from "react-native";
import { GEAR_LABEL, PLACE_LABEL, type Gear, type PlaceKind } from "../../settings/profile";
import { P } from "../P";
import { ChoiceChips, MultiChips, optionsOf } from "../ui/Chips";

const PLACE_OPTIONS = optionsOf(PLACE_LABEL);
const GEAR_OPTIONS = optionsOf(GEAR_LABEL);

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
    <ChoiceChips options={PLACE_OPTIONS} value={place} onChange={onPlace} />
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
