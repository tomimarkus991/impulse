import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import React, { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { P } from "../P";

export const ScreenHeader = ({ title, right }: { title: string; right?: ReactNode }) => (
  <View className="flex-row items-center px-5 pt-4 pb-2">
    <Pressable
      accessibilityLabel="Back"
      onPress={() => router.back()}
      className="items-center justify-center rounded-full size-11 bg-[#2c2c2b]"
    >
      <Ionicons name="chevron-back" size={20} color="#E5E5E7" />
    </Pressable>
    <P className="flex-1 text-xl text-center" fontFamily="Rubik-SemiBold" numberOfLines={1}>
      {title}
    </P>
    <View className="items-end min-w-11">{right}</View>
  </View>
);
