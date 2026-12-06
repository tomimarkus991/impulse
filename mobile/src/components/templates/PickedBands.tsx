import React from "react";
import { View } from "react-native";
import type { SelectEquipment } from "../../db/types";
import { combinedAssist, formatAssist } from "../../workout/formatAssist";
import { brandOf, Logo } from "../equipment/brands";
import { P } from "../P";

/** The strip's height by the band's thickness picture */
const THICKNESS: Record<string, number> = {
  "band-thin": 8,
  "band-medium": 12,
  "band-thick": 16,
  "band-extra-thick": 20,
};
/** Each extra band in a stack makes the strip this much thicker */
const STACK_STEP = 4;

/**
 * A set's picked bands in place of its kg picker. Bands used together read as one: a strip split
 * into their colours, the names joined, and their kg added up. A band and kg don't mix here;
 * removing the bands brings the kg back.
 */
export const PickedBands = ({
  bands,
  compact = false,
}: {
  bands: SelectEquipment[];
  /** "Each set": a narrower strip and smaller name */
  compact?: boolean;
}) => {
  const nameSize = compact ? 19 : 22;
  const many = bands.length > 1;
  const height =
    Math.max(...bands.map(b => THICKNESS[b.image] ?? 12)) + STACK_STEP * (bands.length - 1);
  const total = combinedAssist(bands);
  const kg = total && formatAssist(total.min, total.max);
  const kgText = kg && many ? `${kg} together` : kg;
  // One shared brand gets its logo once; mixed brands show only the names
  const brands = [...new Set(bands.map(b => b.brand?.trim() || ""))];
  const brand = brands.length === 1 ? brandOf(bands[0].brand) : undefined;
  const names = bands.map(b => b.name).join(" + ");
  const plainName =
    !many && bands[0].brand?.trim() ? `${bands[0].brand.trim()} · ${bands[0].name}` : names;

  return (
    <View className="items-center gap-1.5 py-2">
      <View
        accessible
        accessibilityLabel={[many ? names : plainName, kgText].filter(Boolean).join(", ")}
        className="items-center gap-1.5"
      >
        <View
          className="flex-row overflow-hidden"
          style={{ width: compact ? 120 : 150, height, borderRadius: height / 2 }}
        >
          {bands.map(b => (
            <View key={b.id} style={{ flex: 1, backgroundColor: b.color }} />
          ))}
          {/* A darker bottom edge over every colour, so the strip reads as a band */}
          <View
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: Math.max(2, Math.round(height / 5)),
              backgroundColor: "rgba(0,0,0,0.3)",
            }}
          />
        </View>
        <View className="flex-row flex-wrap items-center justify-center gap-1.5">
          {brand && (
            <Logo brand={brand} size={brand.tint ? nameSize - 2 : nameSize} tint={brand.tint} />
          )}
          <P
            style={{ fontSize: nameSize }}
            className="text-center text-white"
            fontFamily="Rubik-Bold"
          >
            {brand ? names : plainName}
          </P>
        </View>
        {kgText && <P className="text-[14px] text-[#a1a1a6]">{kgText}</P>}
      </View>
      <P className="text-[12px] text-center text-[#6b6b70]">
        {many ? "Remove the bands to add kg instead" : "Remove the band to add kg instead"}
      </P>
    </View>
  );
};
