import React, { useState } from "react";
import { Pressable, View } from "react-native";
import type { EquipmentInput } from "../../db/equipment";
import type { SelectEquipment } from "../../db/types";
import { BAND_IMAGES, STRENGTH_LABEL, STRENGTHS } from "../../workout/labels";
import { ColorSwatches } from "../calendar/addSheet/ColorSwatches";
import { P } from "../P";
import { ChoiceChips, optionsOf } from "../ui/Chips";
import { Field, toNumber } from "../ui/Field";
import { BandPicture } from "./BandPicture";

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
};

// Default picture per strength; the user can still pick another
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
  const [brand, setBrand] = useState(initial?.brand ?? "");
  const [strength, setStrength] = useState(initial?.strength ?? "medium");
  const [color, setColor] = useState(initial?.color ?? BAND_COLORS.red);
  const [image, setImage] = useState(initial?.image ?? "band-medium");
  const [assistKg, setAssistKg] = useState(initial?.assistKg?.toString() ?? "");
  const trimmed = name.trim();

  return (
    <View className="gap-4">
      <View className="flex-row items-center gap-3">
        <BandPicture image={image} color={color} size={56} />
        <P className="flex-1 text-xl" fontFamily="Rubik-SemiBold">
          {initial ? "Edit band" : "New band"}
        </P>
      </View>
      <Field
        label="Name"
        placeholder="e.g. Gornation heavy"
        value={name}
        onChangeText={setName}
        autoFocus={!initial}
      />
      <Field
        label="Brand (optional)"
        placeholder="e.g. Gornation"
        value={brand}
        onChangeText={setBrand}
      />
      <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">Strength</P>
      <ChoiceChips
        options={optionsOf(STRENGTH_LABEL)}
        value={strength as (typeof STRENGTHS)[number]}
        onChange={s => {
          setStrength(s);
          setImage(IMAGE_FOR[s]);
        }}
      />
      <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">Picture</P>
      <View className="flex-row gap-3">
        {BAND_IMAGES.map(img => (
          <Pressable
            key={img}
            accessibilityLabel={img}
            accessibilityState={{ selected: img === image }}
            onPress={() => setImage(img)}
            className="items-center justify-center p-2 rounded-[12px]"
            style={{ borderWidth: 2, borderColor: img === image ? "#fff" : "transparent" }}
          >
            <BandPicture image={img} color={color} />
          </Pressable>
        ))}
      </View>
      <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">Colour</P>
      <ColorSwatches palette={BAND_COLORS} selected={color} onSelect={setColor} />
      <Field
        label="Assistance kg (optional)"
        placeholder="e.g. 25"
        keyboardType="decimal-pad"
        value={assistKg}
        onChangeText={setAssistKg}
      />
      <View className="flex-row gap-2.5">
        {onRemove && (
          <Pressable
            onPress={onRemove}
            className="items-center justify-center px-4 h-[52px] rounded-[14px] bg-[#3a2321]"
          >
            <P className="text-base text-[#ff6961]" fontFamily="Rubik-Medium">
              Remove
            </P>
          </Pressable>
        )}
        <Pressable
          onPress={onCancel}
          className="items-center justify-center flex-1 h-[52px] rounded-[14px] bg-[#2c2c2b]"
        >
          <P className="text-base" fontFamily="Rubik-Medium">
            Cancel
          </P>
        </Pressable>
        <Pressable
          disabled={!trimmed}
          onPress={() =>
            onSave({
              name: trimmed,
              brand: brand.trim() || null,
              strength,
              color,
              image,
              assistKg: toNumber(assistKg),
            })
          }
          className="items-center justify-center flex-1 h-[52px] rounded-[14px]"
          style={{ backgroundColor: trimmed ? "#0A84FF" : "#3a3a39" }}
        >
          <P className="text-base text-white" fontFamily="Rubik-SemiBold">
            Save
          </P>
        </Pressable>
      </View>
    </View>
  );
};
