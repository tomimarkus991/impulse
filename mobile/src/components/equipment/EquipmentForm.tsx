import React, { useEffect, useRef, useState } from "react";
import { TextInput, View } from "react-native";
import type { EquipmentInput } from "../../db/equipment";
import type { SelectEquipment } from "../../db/types";
import { STRENGTH_LABEL, STRENGTHS } from "../../workout/labels";
import { ColorSwatches } from "../calendar/addSheet/ColorSwatches";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { optionsOf } from "../ui/Chips";
import { Field, toNumber } from "../ui/Field";
import { SlidingTabs } from "../ui/SlidingTabs";
import { orderAssist } from "../../workout/formatAssist";
import { bandName, needsBandSuffix } from "../../workout/bandName";
import { BandPicture } from "./BandPicture";
import { BRANDS, BrandChip } from "./brands";

// Common band colours (Gornation and most brands colour-code by strength)
export const BAND_COLORS = {
  yellow: "#eab308",
  red: "#dc2626",
  black: "#27272a",
  purple: "#7c3aed",
  green: "#16a34a",
  blue: "#2563eb",
  orange: "#ea580c",
  grey: "#a1a1aa",
  pink: "#ec4899",
};

// The picture follows the strength: a thicker loop for a stronger band
const IMAGE_FOR: Record<(typeof STRENGTHS)[number], string> = {
  light: "band-thin",
  medium: "band-medium",
  heavy: "band-thick",
  extra_heavy: "band-extra-thick",
};

export const EquipmentForm = ({
  initial,
  onSave,
  onCancel,
  onRemove,
}: {
  initial?: SelectEquipment;
  onSave: (input: EquipmentInput) => void;
  onCancel: () => void;
  onRemove?: () => void;
}) => {
  const [name, setName] = useState(initial?.name ?? "");
  // autoFocus doesn't stick inside the sliding Modal, so focus after the slide-in
  const nameRef = useRef<TextInput>(null);
  useEffect(() => {
    if (initial) return;
    const t = setTimeout(() => nameRef.current?.focus(), 350);
    return () => clearTimeout(t);
  }, [initial]);
  const [brand, setBrand] = useState(initial?.brand ?? "");
  const [strength, setStrength] = useState(initial?.strength ?? "medium");
  const [color, setColor] = useState(initial?.color ?? BAND_COLORS.red);
  // Existing bands keep their saved picture until the strength changes
  const [image, setImage] = useState(
    initial?.image ?? IMAGE_FOR[strength as (typeof STRENGTHS)[number]] ?? "band-medium"
  );
  // Bands are rated as a range, e.g. 10–15 kg; either end may be left empty
  const [assistKg, setAssistKg] = useState(initial?.assistKg?.toString() ?? "");
  const [assistKgMax, setAssistKgMax] = useState(initial?.assistKgMax?.toString() ?? "");
  const trimmed = name.trim();

  return (
    <View className="gap-4">
      <View className="flex-row items-center gap-3">
        <BandPicture image={image} color={color} size={56} />
        <P className="flex-1 text-xl" fontFamily="Rubik-SemiBold">
          {initial ? "Edit band" : "New band"}
        </P>
      </View>
      <View>
        <Field
          label="Name"
          placeholder="e.g. Medium"
          value={name}
          onChangeText={setName}
          ref={nameRef}
        />
        {/* Ghost ending: "medium" is saved as "medium band" */}
        {needsBandSuffix(name) && (
          <View
            pointerEvents="none"
            className="absolute left-4 right-4 bottom-0 h-[50px] flex-row items-center"
          >
            <P className="text-base opacity-0" fontFamily="Rubik-Regular" numberOfLines={1}>
              {name}
            </P>
            <P className="text-base text-[#8e8e93]" fontFamily="Rubik-Regular">
              {" band"}
            </P>
          </View>
        )}
      </View>
      <Field
        label="Brand (optional)"
        placeholder="e.g. Gornation"
        value={brand}
        onChangeText={setBrand}
      />
      {/* Quick picks under the brand field; tapping the active one clears it */}
      <View className="flex-row gap-3">
        {BRANDS.map(b => {
          const active = brand.trim().toLowerCase() === b.name.toLowerCase();
          return (
            <BrandChip
              key={b.name}
              brand={b}
              selected={active}
              onPress={() => setBrand(active ? "" : b.name)}
            />
          );
        })}
      </View>
      <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">Strength</P>
      <SlidingTabs
        options={optionsOf(STRENGTH_LABEL)}
        value={strength as (typeof STRENGTHS)[number]}
        onChange={s => {
          setStrength(s);
          setImage(IMAGE_FOR[s]);
        }}
      />
      <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">Colour</P>
      <ColorSwatches palette={BAND_COLORS} selected={color} onSelect={setColor} allowCustom />
      <View className="flex-row gap-3">
        <View className="flex-1">
          <Field
            label="Assist kg from"
            placeholder="e.g. 10"
            keyboardType="decimal-pad"
            value={assistKg}
            onChangeText={setAssistKg}
          />
        </View>
        <View className="flex-1">
          <Field
            label="to"
            placeholder="e.g. 15"
            keyboardType="decimal-pad"
            value={assistKgMax}
            onChangeText={setAssistKgMax}
          />
        </View>
      </View>
      <View className="flex-row gap-2.5">
        {onRemove && (
          <RealButton variant="danger" title="Remove" onPress={onRemove} />
        )}
        <RealButton variant="neutral" title="Cancel" onPress={onCancel} className="flex-1" />
        <RealButton
          title="Save"
          className="flex-1"
          disabled={!trimmed}
          onPress={() =>
            onSave({
              name: bandName(trimmed),
              brand: brand.trim() || null,
              strength,
              color,
              image,
              ...orderAssist(toNumber(assistKg), toNumber(assistKgMax)),
            })
          }
        />
      </View>
    </View>
  );
};
