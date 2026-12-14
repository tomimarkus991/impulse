import React from "react";
import { Pressable, Switch, View } from "react-native";
import { dayOffCaption, type DayOff } from "../../workout/trip";
import { P } from "../P";
import { Icon } from "../ui/Icon";

const Row = ({
  label,
  lead,
  value,
  onChange,
}: {
  label: string;
  lead: React.ReactNode;
  value: boolean;
  onChange: (on: boolean) => void;
}) => (
  <Pressable
    accessibilityRole="switch"
    accessibilityState={{ checked: value }}
    accessibilityLabel={label}
    onPress={() => onChange(!value)}
    className="flex-row items-center gap-3 h-[52px] pl-4 pr-3 rounded-[14px] bg-[#2c2c2b]"
  >
    {lead}
    <P className="flex-1 text-[17px]" numberOfLines={1}>
      {label}
    </P>
    <Switch
      value={value}
      onValueChange={onChange}
      trackColor={{ true: "#0A84FF", false: "#48484a" }}
      thumbColor="#FFFFFF"
    />
  </Pressable>
);

/**
 * "✈ Away, training is different" and "Busy, quick workouts only": a typed event's days off,
 * which don't count as missed. At most one is on; turning one on turns the other off.
 */
export const DayOffToggles = ({
  value,
  days,
  onChange,
}: {
  value: DayOff;
  days: number;
  onChange: (next: DayOff) => void;
}) => (
  <View className="gap-1.5">
    <Row
      label="Away, training is different"
      lead={<P className="text-[17px]">✈</P>}
      value={value === "trip"}
      onChange={on => onChange(on ? "trip" : null)}
    />
    <Row
      label="Busy, quick workouts only"
      lead={<Icon name="pause" size={18} />}
      value={value === "busy"}
      onChange={on => onChange(on ? "busy" : null)}
    />
    {value && <P className="px-1 text-[13px] text-[#a1a1a6]">{dayOffCaption(value, days)}</P>}
  </View>
);
