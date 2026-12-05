import React from "react";
import { Image, Pressable, View } from "react-native";
import { P } from "../P";
import { Lip } from "../ui/Lip";
import { SelectRing } from "../ui/SelectRing";

/**
 * Known band brands with their logo and colours. The Gornation mark is a white-on-transparent
 * crop of the inverted triangle (the wordmark is unreadable at chip size), so it can be tinted.
 * The Decathlon logo is its blue square; the chip and badge take the same blue so it blends.
 */
type Brand = {
  name: string;
  logo: number;
  /** tint for the logo on a neutral surface; undefined keeps its own colours */
  tint?: string;
  selected: {
    bg: string;
    lip: string;
    text: string;
    logoTint?: string;
    glow: string;
    outline?: string;
  };
  /** no lip = a flat pill */
  badge: { bg: string; lip?: string; text: string };
};

export const BRANDS: Brand[] = [
  {
    name: "Gornation",
    logo: require("../../../assets/images/brands/gornation-mark.png"),
    tint: "#FFFFFF",
    // Gornation: the grey pill with a white mark, white text and a white outline
    selected: {
      bg: "#4a4a49",
      lip: "#262625",
      text: "#FFFFFF",
      logoTint: "#FFFFFF",
      glow: "#FFFFFF",
      outline: "#FFFFFF",
    },
    badge: { bg: "#3a3a39", text: "#FFFFFF" },
  },
  {
    name: "Decathlon",
    logo: require("../../../assets/images/brands/decathlon.png"),
    selected: {
      bg: "#3540C0",
      lip: "#222a85",
      text: "#FFFFFF",
      glow: "#3540C0",
      outline: "#9AA2FF",
    },
    badge: { bg: "#3540C0", lip: "#222a85", text: "#FFFFFF" },
  },
];

export const brandOf = (name: string | null | undefined) => {
  const key = name?.trim().toLowerCase();
  return key ? BRANDS.find(b => b.name.toLowerCase() === key) : undefined;
};

/** The Decathlon square is rounded so it sits in a pill; the Gornation mark keeps its triangle. */
export const Logo = ({ brand, size, tint }: { brand: Brand; size: number; tint?: string }) => (
  <Image
    source={brand.logo}
    resizeMode="contain"
    style={{
      width: size,
      height: size,
      tintColor: tint,
      borderRadius: brand.tint ? 0 : size * 0.28,
    }}
  />
);

/** Brand quick-pick in the band form: a RealChip-style pressable with the logo left of the name. */
export const BrandChip = ({
  brand,
  selected,
  onPress,
}: {
  brand: Brand;
  selected: boolean;
  onPress: () => void;
}) => {
  const s = brand.selected;
  return (
    <View>
      <SelectRing selected={selected} color={s.outline ?? s.glow} radius={24} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={brand.name}
        accessibilityState={{ selected }}
        onPress={onPress}
      >
        {({ pressed }) => (
          <Lip
            pressed={pressed}
            lip={5}
            sink={3}
            color={selected ? s.bg : "#3a3a39"}
            lipColor={selected ? s.lip : "#1f1f1e"}
            radius={24}
            height={48}
            style={{
              shadowColor: selected ? s.glow : "#000",
              shadowOpacity: selected ? (s.outline ? 0.25 : 0.45) : 0.4,
              shadowRadius: selected ? 12 : 5,
              shadowOffset: { width: 0, height: 4 },
              elevation: pressed ? 1 : 5,
            }}
            faceStyle={{
              borderWidth: selected && s.outline ? 1.5 : 0,
              borderColor: s.outline,
            }}
            faceClassName="flex-row items-center gap-2.5 pl-2.5 pr-5"
          >
            <View
              className="items-center justify-center rounded-full size-8"
              style={{ backgroundColor: selected ? "transparent" : "#262625" }}
            >
              <Logo
                brand={brand}
                size={brand.tint ? 18 : 26}
                tint={selected ? s.logoTint : brand.tint}
              />
            </View>
            <P
              className="text-[15px]"
              fontFamily="Rubik-Medium"
              style={{ color: selected ? s.text : "#E5E5E7" }}
            >
              {brand.name}
            </P>
          </Lip>
        )}
      </Pressable>
    </View>
  );
};

/** The brand on an equipment row: a small raised badge, with the logo when the brand is known. */
export const BrandBadge = ({ name }: { name: string }) => {
  const brand = brandOf(name);
  const look = brand?.badge ?? { bg: "#3a3a39", lip: "#1f1f1e", text: "#E5E5E7" };
  return (
    <Lip
      lip={look.lip ? 3 : 0}
      color={look.bg}
      lipColor={look.lip ?? look.bg}
      radius={999}
      style={{ alignSelf: "flex-start" }}
      faceClassName="flex-row items-center gap-1.5"
      faceStyle={{
        paddingLeft: brand ? 7 : 10,
        paddingRight: 10,
        paddingTop: 4,
        paddingBottom: look.lip ? 3 : 4,
      }}
    >
      {brand && <Logo brand={brand} size={brand.tint ? 12 : 16} tint={brand.tint} />}
      <P className="text-[12px]" fontFamily="Rubik-Medium" style={{ color: look.text }}>
        {brand?.name ?? name}
      </P>
    </Lip>
  );
};
