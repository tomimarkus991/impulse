import { format, isSameMonth } from "date-fns";
import React, { useMemo } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import Animated, { Easing, FadeInUp, FadeOut } from "react-native-reanimated";
import { monthsWithEvents } from "../../db/events";
import { monthChips } from "../../utils/week";
import { P } from "../P";
import { LivingFace } from "../ui/LivingFace";

const MONTH_W = 64;
const YEAR_W = 60;
const GAP = 8;
const CHIP_H = 40;
const SIDE = 20;
// Six years back reaches the oldest imported history (2021); two years ahead is plenty for plans
const BACK = 72;
const AHEAD = 24;
const EASE = Easing.out(Easing.cubic);

interface Props {
  /** The month the calendar shows; highlighted, and the strip opens centred on it */
  selected: Date;
  onPick: (month: Date) => void;
}

/** A sideways row of month chips with a year before each January, opened from the header title. */
export const MonthStrip = ({ selected, onPick }: Props) => {
  const { width } = useWindowDimensions();
  // Built once per opening, centred on the month shown when it opened
  const chips = useMemo(() => monthChips(selected, BACK, AHEAD), [selected]);
  const today = new Date();
  // Read when the strip opens, so it matches the calendar as it is now
  const withData = useMemo(() => monthsWithEvents(), []);

  // Fixed chip widths, so the opening scroll lands the selected month in the middle without measuring
  let x = SIDE;
  let selectedX = 0;
  for (const c of chips) {
    if (c.kind === "month" && isSameMonth(c.month, selected)) selectedX = x;
    x += (c.kind === "year" ? YEAR_W : MONTH_W) + GAP;
  }
  const startX = Math.max(selectedX - (width - MONTH_W) / 2, 0);

  return (
    // Drops in from just above and stops; no bounce
    <Animated.View
      entering={FadeInUp.duration(260).easing(EASE)}
      exiting={FadeOut.duration(160).easing(EASE)}
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentOffset={{ x: startX, y: 0 }}
        contentContainerStyle={{ paddingHorizontal: SIDE, gap: GAP }}
        style={{ marginBottom: 12 }}
      >
        {chips.map(c =>
          c.kind === "year" ? (
            <View
              key={`y${c.year}`}
              style={{
                width: YEAR_W,
                height: CHIP_H,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <P className="text-[16px] text-[#8e8e93]" fontFamily="Rubik-SemiBold">
                {c.year}
              </P>
            </View>
          ) : (
            <MonthChip
              key={c.month.toISOString()}
              month={c.month}
              selected={isSameMonth(c.month, selected)}
              current={isSameMonth(c.month, today)}
              hasData={withData.has(format(c.month, "yyyy-MM"))}
              onPress={() => onPick(c.month)}
            />
          )
        )}
      </ScrollView>
    </Animated.View>
  );
};

const MonthChip = ({
  month,
  selected,
  current,
  hasData,
  onPress,
}: {
  month: Date;
  selected: boolean;
  /** Today's month: blue text, like today in the grid */
  current: boolean;
  /** A dot in the corner when the month has any events */
  hasData: boolean;
  onPress: () => void;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={format(month, "MMMM yyyy")}
    accessibilityState={{ selected }}
    onPress={onPress}
  >
    {/* Plain styles: NativeWind drops a Pressable's style function when it also has a className */}
    {({ pressed }) => (
      <View
        style={{
          width: MONTH_W,
          height: CHIP_H,
          borderRadius: 12,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: selected ? "#0A84FF" : pressed ? "#3a3a39" : "#2c2c2b",
          overflow: "hidden",
        }}
      >
        {selected && <LivingFace radius={12} scale={0.7} />}
        <P
          className="text-[16px]"
          fontFamily="Rubik-SemiBold"
          style={{ color: selected ? "#FFFFFF" : current ? "#0A84FF" : "#E5E5E7" }}
        >
          {format(month, "MMM")}
        </P>
        {hasData && (
          <View
            style={{
              position: "absolute",
              top: 6,
              right: 6,
              width: 6,
              height: 6,
              borderRadius: 3,
              backgroundColor: selected ? "#FFFFFF" : "#0A84FF",
            }}
          />
        )}
      </View>
    )}
  </Pressable>
);
