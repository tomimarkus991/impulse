import React from "react";
import { Pressable, Switch, View } from "react-native";
import { tripCaption } from "../../workout/trip";
import { P } from "../P";

/** "✈ Away, training is different": marks an event as a trip, whose days don't count as missed. */
export const TripToggle = ({
  value,
  days,
  onChange,
}: {
  value: boolean;
  days: number;
  onChange: (trip: boolean) => void;
}) => (
  <View className="gap-1.5">
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel="Away, training is different"
      onPress={() => onChange(!value)}
      className="flex-row items-center gap-3 h-[52px] pl-4 pr-3 rounded-[14px] bg-[#2c2c2b]"
    >
      <P className="flex-1 text-[17px]" numberOfLines={1}>
        ✈ Away, training is different
      </P>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: "#0A84FF", false: "#48484a" }}
        thumbColor="#FFFFFF"
      />
    </Pressable>
    {value && <P className="px-1 text-[13px] text-[#a1a1a6]">{tripCaption(days)}</P>}
  </View>
);
