import React, { useEffect, useRef, useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import type { EquipmentInput } from "../../db/equipment";
import type { SelectEquipment } from "../../db/types";
import { STRENGTH_LABEL, STRENGTHS } from "../../workout/labels";
import { ColorSwatches } from "../calendar/addSheet/ColorSwatches";
import { P } from "../P";
import { optionsOf } from "../ui/Chips";
import { Field, toNumber } from "../ui/Field";
import { SlidingTabs } from "../ui/SlidingTabs";
import { BandPicture } from "./BandPicture";

// Quick picks under the brand field; tapping the active one clears it
const BRAND_SUGGESTIONS = ["Gornation", "Decathlon"];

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
        ref={nameRef}
      />
      <Field
        label="Brand (optional)"
        placeholder="e.g. Gornation"
        value={brand}
        onChangeText={setBrand}
      />
      <View className="flex-row gap-2 -mt-2">
        {BRAND_SUGGESTIONS.map(b => {
          const active = brand.trim() === b;
          return (
            <Pressable
              key={b}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setBrand(active ? "" : b)}
              className="px-3.5 h-9 items-center justify-center rounded-full"
              style={({ pressed }) => ({
                backgroundColor: active ? "#0A84FF" : "#3a3a39",
                transform: [{ scale: pressed ? 0.9 : 1 }],
              })}
            >
              <P className="text-[14px] text-white">{b}</P>
            </Pressable>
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
