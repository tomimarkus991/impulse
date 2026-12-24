import { Icon } from "../ui/Icon";
import React, { useEffect, useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import Animated from "react-native-reanimated";
import type { BandUse, LoadStyle, SelectEquipment } from "../../db/types";
import type { Load } from "../../workout/setBlocks";
import { inputTextStyle } from "../calendar/addSheet/ColorSwatches";
import { formatAssist } from "../../workout/formatAssist";
import { BandPicture } from "../equipment/BandPicture";
import { brandOf, Logo } from "../equipment/brands";
import { P } from "../P";
import { toNumber } from "../ui/Field";
import { useStepNudge } from "../ui/RollingNumber";
import { StepButton } from "../ui/StepButton";
import { LivingFace } from "../ui/LivingFace";

// Tapping a band chip turns it on or off: a band is used or it isn't (no doubled wraps)
export const toggleBand = (bands: BandUse[], id: string): BandUse[] =>
  bands.some(b => b.equipmentId === id)
    ? bands.filter(b => b.equipmentId !== id)
    : [...bands, { equipmentId: id, wraps: 1 }];

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * Inline editor for a load: kg (typed or − / + 1 kg, hold to repeat) and band chips.
 * Inline rather than a sheet, because it opens inside the set editor's sheet.
 */
export const LoadPanel = ({
  title,
  value,
  loadStyle,
  bands,
  onChange,
  onDone,
  onAddBands,
}: {
  title: string;
  value: Load;
  loadStyle: LoadStyle;
  bands: SelectEquipment[];
  onChange: (load: Load) => void;
  onDone: () => void;
  onAddBands: () => void;
}) => {
  const [text, setText] = useState(value.loadKg?.toString() ?? "");
  // Follows kg changed from outside (the weight card's − / +); "12." while typing still matches 12
  useEffect(() => {
    if ((toNumber(text) || null) !== value.loadKg) setText(value.loadKg?.toString() ?? "");
  }, [value.loadKg]);
  const { style: nudgeStyle, nudge } = useStepNudge(6);
  const step = (delta: number) => {
    nudge(delta > 0 ? 1 : -1);
    const next = Math.max(0, round((value.loadKg ?? 0) + delta));
    setText(next ? next.toString() : "");
    onChange({ ...value, loadKg: next || null });
  };

  return (
    <View className="gap-3 p-3 rounded-[18px] bg-[#2c2c2b]">
      <View className="flex-row items-center justify-between">
        <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">{title}</P>
        <Pressable accessibilityRole="button" onPress={onDone} hitSlop={10}>
          <P className="text-[15px] text-primary" fontFamily="Rubik-SemiBold">
            Done
          </P>
        </Pressable>
      </View>
      <View className="flex-row items-center gap-3">
        <StepButton icon="remove" label="1 kg less" onStep={() => step(-1)} />
        <View className="flex-row items-center flex-1 h-11 px-3 rounded-[14px] bg-[#222221]">
          {loadStyle === "bodyweight" && <P className="text-lg text-[#a1a1a6]">+</P>}
          <Animated.View style={[{ flex: 1 }, nudgeStyle]}>
            <TextInput
              accessibilityLabel={loadStyle === "bodyweight" ? "Added kg" : "Weight kg"}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor="#6b6b6e"
              value={text}
              onChangeText={t => {
                setText(t);
                onChange({ ...value, loadKg: toNumber(t) || null });
              }}
              className="flex-1 text-lg text-center text-white"
              style={[inputTextStyle, { fontFamily: "Rubik-SemiBold" }]}
            />
          </Animated.View>
          <P className="text-lg text-[#a1a1a6]">kg</P>
        </View>
        <StepButton icon="add" label="1 kg more" onStep={() => step(1)} />
      </View>
      <BandChips bands={bands} value={value} onChange={onChange} onAddBands={onAddBands} />
    </View>
  );
};

/** "Gornation, band 2, 5–15 kg": a band chip read aloud */
export const bandLabel = (b: SelectEquipment) =>
  [b.brand?.trim(), b.name, formatAssist(b.assistKg, b.assistKgMax)].filter(Boolean).join(", ");

/** One band: its picture, brand and name, then its kg; blue while in use */
export const BandChip = ({ band: b, on }: { band: SelectEquipment; on: boolean }) => {
  const brand = brandOf(b.brand);
  const kg = formatAssist(b.assistKg, b.assistKgMax);
  return (
    // Two rows: the brand and name, then the band's kg
    <View
      className="flex-row items-center gap-2 pl-2.5 pr-3 py-1.5 min-h-9 rounded-[12px] overflow-hidden"
      style={{ backgroundColor: on ? "#0A84FF" : "#3a3a39" }}
    >
      {on && <LivingFace radius={12} scale={0.7} />}
      <BandPicture image={b.image} color={b.color} size={20} />
      <View>
        <View className="flex-row items-center gap-1">
          {brand ? (
            <>
              <Logo brand={brand} size={brand.tint ? 14 : 16} tint={brand.tint} />
              <P className="text-[14px] text-white">· {b.name}</P>
            </>
          ) : (
            <P className="text-[14px] text-white">
              {b.brand?.trim() ? `${b.brand.trim()} · ${b.name}` : b.name}
            </P>
          )}
        </View>
        {kg && <P className="text-[11px] text-white/65">{kg}</P>}
      </View>
    </View>
  );
};

/**
 * The user's bands as chips (tap to use or drop one), or a link to add some.
 * Collapsed it shows only the bands in use plus "+ Band", so five bands don't fill the editor;
 * "+ Band" opens every chip.
 */
export const BandChips = ({
  bands,
  value,
  onChange,
  onAddBands,
}: {
  bands: SelectEquipment[];
  value: Load;
  onChange: (load: Load) => void;
  onAddBands: () => void;
}) => {
  const [expanded, setExpanded] = useState(false);
  if (bands.length === 0)
    return (
      <Pressable onPress={onAddBands} className="flex-row items-center gap-2 h-10">
        <Icon name="add-circle" size={20} color="#0A84FF" />
        <P className="text-[15px] text-primary">Add your bands</P>
      </Pressable>
    );
  const shown = expanded ? bands : bands.filter(b => value.bands.some(u => u.equipmentId === b.id));
  return (
    <View className="flex-row flex-wrap gap-2">
      {shown.map(b => {
        const on = value.bands.some(u => u.equipmentId === b.id);
        return (
          <Pressable
            key={b.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            accessibilityLabel={bandLabel(b)}
            onPress={() => onChange({ ...value, bands: toggleBand(value.bands, b.id) })}
          >
            <BandChip band={b} on={on} />
          </Pressable>
        );
      })}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={expanded ? "Hide bands" : "Add a band"}
        onPress={() => setExpanded(e => !e)}
      >
        <View className="flex-row items-center gap-1.5 px-3 min-h-9 rounded-[12px] bg-[#3a3a39]">
          <Icon name={expanded ? "chevron-up" : "add"} size={18} color="#fff" />
          <P className="text-[14px] text-white">{expanded ? "Hide" : "Band"}</P>
        </View>
      </Pressable>
    </View>
  );
};
