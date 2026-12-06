import React from "react";
import { View } from "react-native";
import type { SelectEquipment } from "../../db/types";
import { shortBandName } from "../../workout/bandName";
import { formatAssist } from "../../workout/formatAssist";
import { brandOf, Logo } from "../equipment/brands";
import { P } from "../P";

/** The colour strip's height by the band's thickness picture */
const THICKNESS: Record<string, number> = {
  "band-thin": 3,
  "band-medium": 4,
  "band-thick": 6,
  "band-extra-thick": 7,
};
const LOGO = 14;

/** A band on a set row: its colour as a short strip, the brand logo, a short name and its kg. */
export const BandChip = ({ band, wraps = 1 }: { band: SelectEquipment; wraps?: number }) => {
  const brand = brandOf(band.brand);
  const name = shortBandName(band.name, brand?.name);
  const kg = formatAssist(band.assistKg, band.assistKgMax);
  const label = [wraps === 2 ? `${name} ×2` : name, kg].filter(Boolean).join(" · ");
  return (
    <View
      accessible
      accessibilityLabel={[band.name, kg].filter(Boolean).join(", ")}
      className="flex-row items-center gap-[5px] px-[7px] py-[3px] rounded-[8px] bg-[#3a3a39]"
    >
      <View
        style={{
          width: 18,
          height: THICKNESS[band.image] ?? 4,
          borderRadius: 2,
          backgroundColor: band.color,
        }}
      />
      {brand && <Logo brand={brand} size={brand.tint ? LOGO - 2 : LOGO} tint={brand.tint} />}
      <P className="text-[12px] text-[#E5E5E7]" fontFamily="Rubik-SemiBold">
        {label}
      </P>
    </View>
  );
};
