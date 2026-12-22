import React from "react";
import { Pressable, View } from "react-native";
import {
  harderHelp,
  shiftNumber,
  type ExerciseSetting,
  type ListSetting,
  type NumberSetting,
  type SetSettings,
} from "../../workout/settings";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";

type Props = {
  settings: ExerciseSetting[];
  values: SetSettings;
  onChange: (values: SetSettings) => void;
  /** Read-only on a finished workout */
  disabled?: boolean;
};

type RowProps<S> = { setting: S } & Omit<Props, "settings">;

/** A number setting: − / value / +, by its step, like the timed card's − / +, with its help line */
const NumberRow = ({ setting, values, onChange, disabled }: RowProps<NumberSetting>) => {
  const v = values[setting.id];
  const set = typeof v === "number";
  const shift = (dir: 1 | -1) => {
    const next = shiftNumber(setting, v, dir);
    // − from 0 clears it: the key goes and the strip shows "—"
    const { [setting.id]: _cleared, ...rest } = values;
    onChange(next === undefined ? rest : { ...values, [setting.id]: next });
  };
  return (
    <View className="flex-row items-center gap-1.5">
      <View className="flex-1">
        <P className="text-[14px] text-white" fontFamily="Rubik-Medium" numberOfLines={1}>
          {setting.name}
        </P>
        <P className="text-[12px] text-[#8e8e93]">{harderHelp(setting)}</P>
      </View>
      <RealButton
        variant="neutral"
        size="pillSm"
        icon="remove"
        disabled={disabled}
        accessibilityLabel={`${setting.name}, one less`}
        onPress={() => shift(-1)}
      />
      <View
        accessible
        accessibilityLabel={`${setting.name} ${set ? v : "not set"}`}
        className="h-9 min-w-[48px] items-center justify-center px-1.5"
      >
        <P
          className={set ? "text-[17px] text-white" : "text-[17px] text-[#6b6b6e]"}
          fontFamily="Arimo-Bold"
        >
          {set ? `${v}` : "—"}
        </P>
      </View>
      <RealButton
        variant="neutral"
        size="pillSm"
        icon="add"
        disabled={disabled}
        accessibilityLabel={`${setting.name}, one more`}
        onPress={() => shift(1)}
      />
    </View>
  );
};

/** A list setting: its options in order, easiest first, the chosen one filled blue */
const ListRow = ({ setting, values, onChange, disabled }: RowProps<ListSetting>) => (
  <View className="gap-1">
    <P className="text-[14px] text-white" fontFamily="Rubik-Medium" numberOfLines={1}>
      {setting.name}
    </P>
    <View className="flex-row flex-wrap gap-1.5">
      {setting.options.map(o => {
        const chosen = values[setting.id] === o.id;
        return (
          <Pressable
            key={o.id}
            accessibilityRole="button"
            accessibilityLabel={`${setting.name}: ${o.name}`}
            accessibilityState={{ selected: chosen, disabled }}
            disabled={disabled}
            onPress={() => onChange({ ...values, [setting.id]: o.id })}
            className={`h-9 items-center justify-center rounded-xl px-3 active:opacity-60 ${
              chosen ? "bg-primary" : "bg-[#3a3a39]"
            }`}
          >
            <P className="text-[14px] text-white" fontFamily="Rubik-SemiBold">
              {o.name}
            </P>
          </Pressable>
        );
      })}
    </View>
  </View>
);

/**
 * The exercise settings strip (spec 26): one row per setting. On the card it sets every set not
 * ticked yet; in the set editor, that one set.
 */
export const SettingsStrip = ({ settings, values, onChange, disabled = false }: Props) => (
  <View className="gap-2 mt-1" style={disabled ? { opacity: 0.6 } : undefined}>
    {settings.map(s =>
      s.type === "number" ? (
        <NumberRow key={s.id} setting={s} values={values} onChange={onChange} disabled={disabled} />
      ) : (
        <ListRow key={s.id} setting={s} values={values} onChange={onChange} disabled={disabled} />
      )
    )}
  </View>
);
