import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { useMeasureData } from "../../hooks/useMeasureData";
import { changeColor, dayAndTime, signed, trendSummary } from "../../measure/display";
import { isAfternoon, weightTrend } from "../../measure/rules";
import { WeighInSheet } from "../measure/WeighInSheet";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { LivingFace } from "../ui/LivingFace";

const SquareButton = ({
  label,
  blue,
  onPress,
  children,
}: {
  label: string;
  blue?: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    onPress={onPress}
    hitSlop={4}
    className="size-10 items-center justify-center rounded-xl overflow-hidden active:opacity-60"
    style={{ backgroundColor: blue ? "#0A84FF" : "#3a3a39" }}
  >
    {blue && <LivingFace radius={12} scale={0.6} />}
    {children}
  </Pressable>
);

/** The Progress tab's bodyweight (spec 1.2): the latest weight in one row, a graph and a + */
export const BodyweightRow = () => {
  const data = useMeasureData();
  const [weighing, setWeighing] = useState(false);
  // The morning weigh-in notification opens the sheet; the param is cleared so it opens once
  const { weighIn } = useLocalSearchParams<{ weighIn?: string }>();
  useEffect(() => {
    if (weighIn !== "1") return;
    setWeighing(true);
    router.setParams({ weighIn: undefined });
  }, [weighIn]);
  if (!data) return null;
  const { weighIns, now } = data;
  const [latest, prev] = weighIns;
  const trend = latest ? trendSummary(weightTrend(weighIns, now)) : null;
  const change = latest && prev ? latest.kg - prev.kg : null;

  const openChart = () => router.push("/measurements");

  return (
    // The whole card opens the chart; the + inside still adds a weigh-in
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Open bodyweight chart"
      onPress={openChart}
      className="rounded-[18px] bg-[#222221] py-3 pl-3.5 pr-3 flex-row items-center gap-2.5 active:opacity-80"
    >
      <View className="flex-1">
        {latest ? (
          <>
            <View className="flex-row items-center gap-2">
              <P className="text-[12.5px] text-[#a1a1a6]">{`Bodyweight · ${dayAndTime(latest.at, now)}`}</P>
              {isAfternoon(latest.at) && (
                <View className="rounded-full px-2 py-0.5 bg-[#2c2c2b]">
                  <P className="text-[11px] text-[#a1a1a6]" fontFamily="Rubik-Medium">
                    afternoon
                  </P>
                </View>
              )}
            </View>
            <View className="flex-row items-baseline gap-1.5">
              <P className="text-[28px]" fontFamily="Rubik-SemiBold">
                {latest.kg.toFixed(1)}
              </P>
              <P className="text-[15px] text-[#a1a1a6]">kg</P>
              {change != null && (
                <P
                  className="text-[13px] ml-1"
                  fontFamily="Rubik-Medium"
                  style={{ color: changeColor(change) }}
                >
                  {signed(change)}
                </P>
              )}
            </View>
            {trend && <P className="text-[12.5px] text-[#a1a1a6]">{trend}</P>}
          </>
        ) : (
          <P className="text-[15px] text-[#a1a1a6]">No weigh-ins yet</P>
        )}
        {/* Body measurements were only behind + → Measure body; this puts them in sight */}
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Measure body"
          hitSlop={8}
          onPress={() => router.push("/measure")}
          className="self-start mt-1 active:opacity-60"
        >
          <P className="text-[13px]" style={{ color: "#0A84FF" }} fontFamily="Rubik-Medium">
            Measure
          </P>
        </Pressable>
      </View>
      <SquareButton label="Bodyweight chart" onPress={openChart}>
        <Icon name="graph" size={26} />
      </SquareButton>
      <SquareButton label="Add bodyweight" blue onPress={() => setWeighing(true)}>
        <Icon name="add" size={22} color="#FFFFFF" />
      </SquareButton>
      {weighing && <WeighInSheet onClose={() => setWeighing(false)} />}
    </Pressable>
  );
};
