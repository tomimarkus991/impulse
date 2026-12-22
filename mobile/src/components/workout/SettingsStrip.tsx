import React, { useEffect, useRef, useState } from "react";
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

/** How long the strip shows a change before trusting the saved values again */
const SENT_HOLD_MS = 1500;

/** Makes the next values from the latest ones, so taps quicker than a render still add up */
type Change = (make: (latest: SetSettings) => SetSettings) => void;

type RowProps<S> = { setting: S; values: SetSettings; onChange: Change; disabled?: boolean };

/** A number setting: − / value / +, by its step, like the timed card's − / +, with its help line */
const NumberRow = ({ setting, values, onChange, disabled }: RowProps<NumberSetting>) => {
  const v = values[setting.id];
  const set = typeof v === "number";
  const shift = (dir: 1 | -1) =>
    onChange(latest => {
      const next = shiftNumber(setting, latest[setting.id], dir);
      // − from 0 clears it: the key goes and the strip shows "—"
      const { [setting.id]: _cleared, ...rest } = latest;
      return next === undefined ? rest : { ...latest, [setting.id]: next };
    });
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
            onPress={() => onChange(latest => ({ ...latest, [setting.id]: o.id }))}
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
export const SettingsStrip = ({ settings, values, onChange, disabled = false }: Props) => {
  // The card saves and reloads after each tap, so its values lag behind quick taps. Show the
  // values last sent until the props catch up, or a fast + + + would count from a stale value.
  // A change that wasn't saved (a finished workout asks first) lets go after a moment.
  const [sent, setSent] = useState<SetSettings | null>(null);
  if (sent && JSON.stringify(sent) === JSON.stringify(values)) setSent(null);
  useEffect(() => {
    if (!sent) return;
    const t = setTimeout(() => setSent(null), SENT_HOLD_MS);
    return () => clearTimeout(t);
  }, [sent]);
  const shown = sent ?? values;
  // Two taps can land before the next render; the second builds on the first through this
  const latest = useRef(shown);
  latest.current = shown;
  const change: Change = make => {
    const next = make(latest.current);
    latest.current = next;
    setSent(next);
    onChange(next);
  };
  return (
    <View className="gap-2 mt-1" style={disabled ? { opacity: 0.6 } : undefined}>
      {settings.map(s =>
        s.type === "number" ? (
          <NumberRow key={s.id} setting={s} values={shown} onChange={change} disabled={disabled} />
        ) : (
          <ListRow key={s.id} setting={s} values={shown} onChange={change} disabled={disabled} />
        )
      )}
    </View>
  );
};
