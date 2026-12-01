import clsx from "clsx";
import React from "react";
import { Pressable, View } from "react-native";
import { P } from "../P";

type Option<T extends string> = { value: T; label: string };

const Chip = ({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityState={{ selected }}
    onPress={onPress}
    className={clsx(
      "px-3.5 h-9 justify-center rounded-full",
      selected ? "bg-primary" : "bg-[#3a3a39]"
    )}
  >
    <P className={clsx("text-[15px]", selected ? "text-white" : "text-[#E5E5E7]")}>{label}</P>
  </Pressable>
);

export const ChoiceChips = <T extends string>({
  options,
  value,
  onChange,
  wrap = true,
}: {
  options: Option<T>[];
  value: T | null;
  onChange: (value: T) => void;
  /** false keeps one row, e.g. inside a horizontal ScrollView */
  wrap?: boolean;
}) => (
  <View className={clsx("flex-row gap-2", wrap ? "flex-wrap" : "flex-nowrap")}>
    {options.map(o => (
      <Chip
        key={o.value}
        label={o.label}
        selected={o.value === value}
        onPress={() => onChange(o.value)}
      />
    ))}
  </View>
);

export const MultiChips = <T extends string>({
  options,
  values,
  onChange,
}: {
  options: Option<T>[];
  values: T[];
  onChange: (values: T[]) => void;
}) => (
  <View className="flex-row flex-wrap gap-2">
    {options.map(o => (
      <Chip
        key={o.value}
        label={o.label}
        selected={values.includes(o.value)}
        onPress={() =>
          onChange(
            values.includes(o.value) ? values.filter(v => v !== o.value) : [...values, o.value]
          )
        }
      />
    ))}
  </View>
);

/** Turns a label record (labels.ts) into chip options. */
export const optionsOf = <T extends string>(labels: Record<T, string>): Option<T>[] =>
  (Object.keys(labels) as T[]).map(value => ({ value, label: labels[value] }));
